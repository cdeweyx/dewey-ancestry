"""Copies a RootsMagic file and its media folder into the private data folder, and proves the copy."""
import datetime
import hashlib
import json
import os
import shutil
import sqlite3
import subprocess
import sys

from guard import Label, say
from readers import open_rm

DATA = os.path.expanduser('~/Documents/development/projects.nosync/dewey-ancestry-data')


def digest(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def listing(folder):
    return {os.path.relpath(os.path.join(d, f), folder): os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(folder) for f in fs}


def in_git(path):
    while not os.path.isdir(path):
        path = os.path.dirname(path)
    return subprocess.run(['git', '-C', path, 'rev-parse'], capture_output=True).returncode == 0


def busy(path):
    if any(os.path.exists(path + s) for s in ('-wal', '-journal')):
        return True
    out = subprocess.run(['lsof', '-Fc', '--', path], capture_output=True, text=True).stdout
    return any(line.startswith('cRoots') for line in out.splitlines())


def copy(source, data=DATA):
    source = os.path.abspath(os.path.expanduser(source))
    media = os.path.splitext(source)[0] + '_media'
    if busy(source):
        sys.exit('RootsMagic still has the file open. Nothing copied.')
    if in_git(data):
        sys.exit('The data folder is inside a git repo. Nothing copied.')
    stamp = datetime.datetime.now().strftime('%Y-%m-%d-%H%M%S')
    folder = os.path.join(data, 'rootsmagic', stamp)
    os.makedirs(folder)
    os.chmod(data, 0o700)
    before = digest(source)
    tree = os.path.join(folder, 'tree.rmtree')
    shutil.copyfile(source, tree)
    if not before == digest(tree) == digest(source):
        sys.exit('The file changed while it was being copied. Run it again.')
    want = listing(media) if os.path.isdir(media) else {}
    if want:
        shutil.copytree(media, os.path.join(folder, 'media'))
    got = listing(os.path.join(folder, 'media')) if want else {}
    same = want == got == (listing(media) if want else {}) and all(
        digest(os.path.join(media, f)) == digest(os.path.join(folder, 'media', f)) for f in want)
    with open(os.path.join(folder, 'origin.json'), 'w') as f:
        json.dump({'tree': source, 'media': media, 'sha256': before}, f)
    for d, _, fs in os.walk(folder):
        for f in fs:
            os.chmod(os.path.join(d, f), 0o444)
    db = open_rm(tree)
    healthy = db.execute('PRAGMA quick_check').fetchone()[0] == 'ok'
    db.close()
    say('Copied. The tree is {:,} bytes and matches the original.', os.path.getsize(tree))
    say('It opens cleanly: {}.', Label('yes' if healthy else 'NO'))
    say('Media: {:,} files here, {:,} in the original, {:,} bytes. Every file matches: {}.', len(got), len(want), sum(got.values()),
        Label('yes' if same else 'NO'))
    say('Copy folder: {}', Label(stamp))
    return folder
