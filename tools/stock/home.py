"""Finds the person the tree should start from, without printing who it is."""
import json
import os
import subprocess
import sys

from readers import read


def saved(folder):
    try:
        with open(os.path.join(folder, '..', 'home.json')) as f:
            return json.load(f)['id']
    except OSError:
        return None


def from_this_mac(tree):
    """People whose first name and surname match the name on this Mac's account."""
    full = subprocess.run(['id', '-F'], capture_output=True, text=True).stdout.lower().split()
    if len(full) < 2:
        return []
    return [p.id for p in tree.people.values() if p.given.lower().split()[:1] == full[:1] and p.surname.lower().strip() == full[-1]]


def pick(folder):
    """For Conor, in their own terminal: shows names, so it won't run anywhere else."""
    if not (sys.stdin.isatty() and sys.stdout.isatty()) or os.environ.get('CLAUDECODE'):
        sys.exit('This one shows names, so run it yourself in Terminal.')
    tree = read(os.path.join(folder, 'tree.rmtree'))
    want = input('Type part of your name as it is in the tree: ').lower().split()
    found = [p for p in tree.people.values() if all(w in f'{p.given} {p.surname}'.lower() for w in want)][:30]
    for i, p in enumerate(found, 1):
        print(f'{i}. {p.given} {p.surname}, born {p.born.year if p.born else "?"}')
    n = int(input('Which number is you? '))
    with open(os.path.join(folder, '..', 'home.json'), 'w') as f:
        json.dump({'id': found[n - 1].id}, f)
    print('Saved on this Mac.')
