"""Reads a RootsMagic file or a GEDCOM into the same Tree. Never writes to either."""
import os
import re
import sqlite3
import unicodedata
import urllib.parse
from collections import Counter

from model import Cite, Event, Link, Media, Person, Tree, kind_of, rm_date, words_date


def _nocase(a, b):
    def f(s):
        return ''.join(c for c in unicodedata.normalize('NFKD', s or '') if not unicodedata.combining(c)).casefold()
    a, b = f(a), f(b)
    return (a > b) - (a < b)


def open_rm(path):
    db = sqlite3.connect('file:' + urllib.parse.quote(os.path.abspath(path)) + '?mode=ro&immutable=1', uri=True)
    db.create_collation('RMNOCASE', _nocase)
    db.execute('PRAGMA query_only=1')
    db.text_factory = lambda b: b.decode('utf-8', 'replace')
    db.row_factory = sqlite3.Row
    return db


def _text(blob):
    if isinstance(blob, bytes):
        blob = blob.decode('utf-8', 'replace')
    return blob or ''


def _norm(s):
    return re.sub(r'\W+', ' ', re.sub(r'<[^>]+>', ' ', s or '')).strip().lower()


def read_rootsmagic(path):
    db, t = open_rm(path), Tree()
    have = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}

    def rows(sql):
        return db.execute(sql).fetchall()
    preferred, seen = {}, Counter()
    for r in rows('SELECT * FROM PersonTable'):
        t.people[r['PersonID']] = Person(r['PersonID'], {0: 'm', 1: 'f'}.get(r['Sex'], '?'), marked_living=bool(r['Living']))
        preferred[r['PersonID']] = r['ParentID']
    name_owner = {}
    for r in rows('SELECT * FROM NameTable ORDER BY IsPrimary DESC, NameID'):
        name_owner[r['NameID']] = r['OwnerID']
        p = t.people.get(r['OwnerID'])
        if p and r['IsPrimary']:
            p.given, p.surname, p.file_birth = _text(r['Given']), _text(r['Surname']), r['BirthYear'] or 0
    fams = {r['FamilyID']: r for r in rows('SELECT * FROM FamilyTable')}
    t.families = len(fams)
    couple = {}
    for f in fams.values():
        couple[f['FamilyID']] = [x for x in (f['FatherID'], f['MotherID']) if x in t.people]
        if len(couple[f['FamilyID']]) == 2:
            t.couples.append(tuple(couple[f['FamilyID']]))
        for x, want in ((f['FatherID'], 'm'), (f['MotherID'], 'f')):
            if x in t.people:
                seen['parents checked for sex'] += 1
                seen['parents with the expected sex'] += t.people[x].sex == want
    for r in rows('SELECT * FROM ChildTable'):
        f = fams.get(r['FamilyID'])
        if not f or r['ChildID'] not in t.people:
            continue
        for who, rel, role in ((f['FatherID'], r['RelFather'], 'father'), (f['MotherID'], r['RelMother'], 'mother')):
            if who in t.people:
                seen[f'link code {rel or 0}'] += 1
                t.links.append(Link(r['ChildID'], who, role, not rel, r['FamilyID'], preferred.get(r['ChildID']) == r['FamilyID']))
    places = {r['PlaceID']: r for r in rows('SELECT PlaceID, PlaceType, Name FROM PlaceTable')}
    types = {r['FactTypeID']: _text(r['Name']) for r in rows('SELECT FactTypeID, Name FROM FactTypeTable')}
    events, used = {}, set()
    for r in rows('SELECT * FROM EventTable'):
        raw = _text(r['Date'])
        span = rm_date(raw)
        if re.search(r'[1-9]\d{3}', raw):
            seen['dates with a year'] += 1
            seen['dates I could read'] += bool(span)
        pl, site = places.get(r['PlaceID']), places.get(r['SiteID'])
        e = Event(kind_of(types.get(r['EventType'])), span, _text(pl['Name']) if pl else '', _text(site['Name']) if site else '',
                  _text(r['Details']))
        if pl:
            used.add(r['PlaceID'])
        events[r['EventID']] = e
        for pid in ([r['OwnerID']] if r['OwnerType'] == 0 else couple.get(r['OwnerID'], []) if r['OwnerType'] == 1 else []):
            if pid in t.people:
                t.people[pid].events.append(e)
    if 'WitnessTable' in have:
        for r in rows('SELECT EventID, PersonID FROM WitnessTable'):
            if r['EventID'] in events and r['PersonID'] in t.people and events[r['EventID']].kind in ('census', 'residence'):
                t.people[r['PersonID']].events.append(events[r['EventID']])
    t.places = len(used)
    for p in t.people.values():
        b = p.first('birth')
        if p.file_birth and b:
            seen['birth years compared'] += 1
            seen['birth years that agree'] += (b.lo or 0) <= p.file_birth <= (b.hi or 9999)
    t.sources = {r['SourceID']: _text(r['Name']) for r in rows('SELECT SourceID, Name FROM SourceTable')}
    cites = {}
    for r in rows('SELECT CitationID, SourceID, CitationName, Fields FROM CitationTable'):
        page = ' '.join(re.findall(r'<Value>(.*?)</Value>', _text(r['Fields']), re.S)) or _text(r['CitationName'])
        cites[r['CitationID']] = Cite(r['SourceID'], t.sources.get(r['SourceID'], ''), _norm(page))
    t.citations = len(cites)
    for r in rows('SELECT CitationID, OwnerType, OwnerID FROM CitationLinkTable'):
        c, kind, who = cites.get(r['CitationID']), r['OwnerType'], r['OwnerID']
        seen[f'citation link type {kind}'] += 1
        if not c:
            continue
        if kind == 7:                      # a name; its owner is a person
            kind, who = 0, name_owner.get(who)
        if kind == 0 and who in t.people:
            t.people[who].cites.append(c)
        elif kind == 1:
            for x in couple.get(who, []):
                t.people[x].cites.append(c)
        elif kind == 2 and who in events:
            events[who].cites.append(c)
    media = {}
    for r in rows('SELECT MediaID, MediaType, MediaPath, MediaFile, Caption, Description, URL FROM MultimediaTable'):
        kind = {1: 'image', 2: 'document', 3: 'sound', 4: 'video'}.get(r['MediaType'], 'other')
        media[r['MediaID']] = Media((_text(r['MediaPath']) + '/' + _text(r['MediaFile'])) if r['MediaFile'] else '',
                                    ' '.join((_text(r['Caption']), _text(r['Description']), _text(r['MediaFile']))), kind)
    names = {0: 'person', 1: 'family', 2: 'fact', 3: 'source', 4: 'citation', 5: 'place', 7: 'name'}
    for r in rows('SELECT MediaID, OwnerType, OwnerID, IsPrimary FROM MediaLinkTable'):
        m = media.get(r['MediaID'])
        if m:
            m.on.add(names.get(r['OwnerType'], 'other'))
            if r['OwnerType'] == 0 and r['OwnerID'] in t.people:
                m.people.add(r['OwnerID'])
                if r['IsPrimary']:
                    m.profile.add(r['OwnerID'])
    t.media = list(media.values())
    for label, table, col in (('people', 'PersonTable', 'Note'), ('facts', 'EventTable', 'Note'), ('families', 'FamilyTable', 'Note'),
                              ('sources', 'SourceTable', 'Comments'), ('citations', 'CitationTable', 'Comments')):
        t.notes[label] = sum(bool(_text(r[0]).strip()) for r in rows(f'SELECT {col} FROM {table}'))
    root = db.execute("SELECT DataRec FROM ConfigTable WHERE RecID=1").fetchone()
    m = re.search(r'<RootPerson>(\d+)</RootPerson>', _text(root[0]) if root else '')
    if m and int(m[1]) in t.people:
        t.home = int(m[1])
    t.checks = dict(seen)
    db.close()
    return t


def _ged_lines(path):
    with open(path, 'rb') as f:
        raw = f.read()
    if raw[:2] in (b'\xff\xfe', b'\xfe\xff'):
        text = raw.decode('utf-16')
    else:
        try:
            text = raw.decode('utf-8-sig')
        except UnicodeDecodeError:
            text = raw.decode('cp1252', 'replace')
    root = ['', '', '', []]
    stack = [(-1, root)]
    for line in text.splitlines():
        m = re.match(r'\s*(\d+)\s+(?:(@[^@]+@)\s+)?(\w+)(?: (.*))?$', line)
        if not m:
            continue
        lvl, tag, val = int(m[1]), m[3].upper(), m[4] or ''
        while stack[-1][0] >= lvl:
            stack.pop()
        parent = stack[-1][1]
        if tag in ('CONC', 'CONT'):
            parent[2] += ('\n' if tag == 'CONT' else '') + val
            continue
        node = [tag, m[2] or '', val, []]
        parent[3].append(node)
        stack.append((lvl, node))
    return root[3]


def read_gedcom(path):
    t, seen = Tree(), Counter()
    top = _ged_lines(path)

    def kids(n, *tags):
        return [k for k in n[3] if k[0] in tags]

    def val(n, tag):
        k = kids(n, tag)
        return k[0][2].strip() if k else ''
    t.sources = {n[1]: val(n, 'TITL') for n in top if n[0] == 'SOUR' and n[1]}

    def cites(n):
        out = []
        for s in kids(n, 'SOUR'):
            t.citations += 1
            out.append(Cite(s[2], t.sources.get(s[2], '' if s[2].startswith('@') else s[2]), _norm(val(s, 'PAGE'))))
        return out

    def media_of(n):
        files = kids(n, 'FILE') or [['FILE', '', '', []]]
        form = (val(n, 'FORM') or val(files[0], 'FORM') or files[0][2].rsplit('.', 1)[-1]).lower()
        kind = 'image' if form in ('jpg', 'jpeg', 'png', 'gif', 'bmp', 'tif', 'tiff', 'image', 'heic') else 'document' if form in ('pdf', 'txt', 'doc', 'docx', 'htm') else 'other'
        return Media(files[0][2], ' '.join((val(n, 'TITL'), val(files[0], 'TITL'), files[0][2])), kind)
    media = {n[1]: media_of(n) for n in top if n[0] == 'OBJE' and n[1]}
    inline = []

    def attach(n, label, pid=None):
        for i, o in enumerate(kids(n, 'OBJE')):
            m = media.get(o[2])
            if not m:
                if o[2].startswith('@'):
                    continue
                m = media_of(o)
                inline.append(m)
            m.on.add(label)
            if pid is not None:
                m.people.add(pid)
                if val(o, '_PRIM').upper() == 'Y' or val(n, '_PHOTO') == o[2]:
                    m.profile.add(pid)

    used = set()

    def event(n):
        raw = val(n, 'DATE')
        span = words_date(raw)
        if re.search(r'[1-9]\d{3}', raw):
            seen['dates with a year'] += 1
            seen['dates I could read'] += bool(span)
        if val(n, 'PLAC'):
            used.add(val(n, 'PLAC'))
        attach(n, 'fact')
        for s in kids(n, 'SOUR'):
            attach(s, 'citation')
        adr = kids(n, 'ADDR')
        name = val(n, 'TYPE') if n[0] == 'EVEN' else n[0]
        t.notes['facts'] = t.notes.get('facts', 0) + bool(kids(n, 'NOTE'))
        return Event(kind_of(name), span, val(n, 'PLAC'), adr[0][2] if adr else '', n[2] if n[2] != 'Y' else '', cites(n))
    pedi = {}
    skip = {'NAME', 'SEX', 'FAMC', 'FAMS', 'SOUR', 'OBJE', 'NOTE', 'CHAN', 'RIN', 'REFN', 'HUSB', 'WIFE', 'CHIL', '_PHOTO', 'UID', '_UID'}
    for n in top:
        if n[0] != 'INDI':
            continue
        nm = kids(n, 'NAME')
        m = re.match(r'([^/]*)(?:/([^/]*)/)?', nm[0][2]) if nm else None
        p = Person(n[1], {'M': 'm', 'F': 'f'}.get(val(n, 'SEX'), '?'), m[1].strip() if m else '', (m[2] or '').strip() if m else '')
        p.cites = cites(n) + [c for x in nm for c in cites(x)]
        p.events = [event(k) for k in n[3] if k[0] not in skip]
        for f in kids(n, 'FAMC'):
            pedi[n[1], f[2]] = val(f, 'PEDI').lower()
        attach(n, 'person', n[1])
        t.notes['people'] = t.notes.get('people', 0) + bool(kids(n, 'NOTE'))
        t.people[n[1]] = p
    first = {}
    for n in top:
        if n[0] != 'FAM':
            continue
        t.families += 1
        dad, mum = val(n, 'HUSB'), val(n, 'WIFE')
        two = [x for x in (dad, mum) if x in t.people]
        if len(two) == 2:
            t.couples.append(tuple(two))
        for k in n[3]:
            if k[0] not in skip:
                e = event(k)
                for x in two:
                    t.people[x].events.append(e)
        attach(n, 'family')
        for c in kids(n, 'CHIL'):
            if c[2] not in t.people:
                continue
            first.setdefault(c[2], n[1])
            for who, tag, role in ((dad, '_FREL', 'father'), (mum, '_MREL', 'mother')):
                rel = val(c, tag).lower() or pedi.get((c[2], n[1]), '')
                if who in t.people:
                    t.links.append(Link(c[2], who, role, rel in ('', 'birth', 'natural', 'biological'), n[1], first[c[2]] == n[1]))
    t.media, t.places, t.checks = list(media.values()) + inline, len(used), dict(seen)
    return t


def read(path):
    with open(path, 'rb') as f:
        rm = f.read(15) == b'SQLite format 3'
    return read_rootsmagic(path) if rm else read_gedcom(path)
