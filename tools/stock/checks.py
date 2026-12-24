"""The questions we ask of a tree. Everything here returns numbers or public place names."""
import os
import re
import unicodedata
from collections import Counter, defaultdict

from model import NAMES_PARENTS, Span, source_kind

GENERATIONS = 5


# ---- who is living -------------------------------------------------------------------------------
def living(tree, today):
    """Dead needs a death, burial or probate fact, or proof of an early birth. If we can't tell, they're living."""
    latest = {}
    for p in tree.people.values():
        ends = [p.born.hi] if p.born and p.born.hi else []
        ends += [e.span.hi - (15 if e.kind == 'marriage' else 0) for e in p.events if e.span and e.span.hi]
        latest[p.id] = min(ends, default=None)
    changed = True
    while changed:                                  # a parent is at least 15 years older than their child
        changed = False
        for k in tree.links:
            c = latest.get(k.child)
            if k.birth and c is not None and c - 15 > 0 and (latest[k.parent] is None or c - 15 < latest[k.parent]):
                if c - 15 < 1000:
                    continue
                latest[k.parent] = c - 15
                changed = True
    out = set()
    for p in tree.people.values():
        dead = any(e.kind in ('death', 'burial', 'cremation', 'probate') for e in p.events)
        if not dead and (latest[p.id] is None or latest[p.id] > today - 110):
            out.add(p.id)
    return out


# ---- parents and ancestors -----------------------------------------------------------------------
def parents(tree):
    """child -> the one set of birth parents we follow, preferring the family the program shows first."""
    sets = defaultdict(lambda: defaultdict(list))
    for k in tree.links:
        if k.birth:
            sets[k.child][k.family].append(k)
    out, several = {}, set()
    for child, fams in sets.items():
        if len(fams) > 1:
            several.add(child)
        out[child] = max(fams.values(), key=lambda ks: (ks[0].preferred, len(ks)))
    return out, several


def ancestors(tree, start, follow=lambda k: True, deep=GENERATIONS):
    up, _ = parents(tree)
    found, row = {}, [start]
    for g in range(1, deep + 1):
        nxt = []
        for c in row:
            for k in up.get(c, []):
                if follow(k) and k.parent not in found and k.parent != start:
                    found[k.parent] = g
                    nxt.append(k.parent)
        row = nxt
    return found


def loops(tree):
    up, state, bad = parents(tree)[0], {}, set()
    for s in tree.people:
        stack = [(s, iter(up.get(s, [])))]
        if state.get(s):
            continue
        state[s] = 1
        while stack:
            n, it = stack[-1]
            k = next(it, None)
            if k is None:
                state[n] = 2
                stack.pop()
            elif state.get(k.parent) == 1:
                bad.add(k.parent)
            elif not state.get(k.parent):
                state[k.parent] = 1
                stack.append((k.parent, iter(up.get(k.parent, []))))
    return len(bad)


# ---- what backs a parent link --------------------------------------------------------------------
PROOF = ['the same page is on both people', 'both have the same kind of record that names families',
         'only the child has a record that often names parents', 'other records only', 'only other people\'s trees', 'nothing at all']


def proof(tree, k):
    """How well a link is backed on paper. It can't prove a link: somebody still has to read the page."""
    c, p = tree.people[k.child].all_cites(), tree.people[k.parent].all_cites()

    def good(cs):
        return [x for x in cs if source_kind(x.title) in NAMES_PARENTS]
    pages = {(x.source, x.page) for x in good(p) if len(x.page) > 12}
    if any((x.source, x.page) in pages for x in good(c)):
        return 0
    if {x.source for x in good(c)} & {x.source for x in good(p)}:
        return 1
    if any(source_kind(x.title) in NAMES_PARENTS - {'marriage', 'census'} for x in c):
        return 2
    real = [x for x in c if source_kind(x.title) != 'other people\'s trees']
    return 3 if real else 4 if c else 5


def impossible(tree, k):
    """Dates that can't both be right, even with the most forgiving reading."""
    c, p = tree.people[k.child].born, tree.people[k.parent]
    out = set()
    if not c:
        return out
    if p.born:
        if c.hi is not None and p.born.lo is not None and c.hi - p.born.lo < 13:
            out.add('parent under 13')
        if c.lo is not None and p.born.hi is not None and c.lo - p.born.hi > (55 if k.role == 'mother' else 80):
            out.add('mother over 55 or father over 80')
    if p.died and p.died.hi is not None and c.lo is not None and c.lo > p.died.hi + (k.role == 'father'):
        out.add('born after the parent died')
    return out


# ---- pictures ------------------------------------------------------------------------------------
RECORD = r'census|certificate|record|regist|draft|index|obituar|newspaper|clipping|\bwill\b|probate|deed|passenger|manifest|naturali|pension|licen[cs]e|director|yearbook|document|application|page|marriage|birth|death|baptis'
GRAVE = r'grave|headstone|tombstone|cemeter|burial|memorial|marker'
PLACEISH = r'\bmap\b|coat of arms|crest|flag|\bdna\b|house|home|church|farm|ship|building|\btown\b'


def picture_kind(m):
    t = m.title.lower().replace('_', ' ')
    if m.kind != 'image':
        return 'document'
    if re.search(GRAVE, t):
        return 'grave'
    if m.on & {'citation', 'source'} or re.search(RECORD, t):
        return 'record'
    if re.search(PLACEISH, t):
        return 'place or symbol'
    return 'photo' if m.people or m.on & {'fact', 'family'} else 'loose'


def file_state(m, files, folder):
    """files: lower-cased name -> path in the copy."""
    name = unicodedata.normalize('NFC', re.split(r'[\\/]', m.path)[-1]).lower()
    if not name:
        return 'no file named'
    path = files.get(name)
    if not path:
        return 'missing'
    size = os.path.getsize(path)
    if size == 0:
        return 'empty'
    with open(path, 'rb') as f:
        head = f.read(16)
        f.seek(max(0, size - 4096))     # some cameras add a little after the end marker
        tail = f.read()
    if head[:3] == b'\xff\xd8\xff':
        return 'good' if b'\xff\xd9' in tail else 'cut short'
    if head[:8] == b'\x89PNG\r\n\x1a\n':
        return 'good' if b'IEND' in tail else 'cut short'
    if head[:4] in (b'%PDF', b'GIF8', b'II*\0', b'MM\0*') or head[:2] == b'BM' or head[4:8] == b'ftyp' or head[:4] == b'RIFF':
        return 'good'
    return 'not a picture' if m.kind == 'image' else 'good'


# ---- places --------------------------------------------------------------------------------------
STREET = r'\b(street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|court|ct|place|pl|terrace|alley|pike|highway|hwy|way|rfd|rural route|route)\b\.?'


def address(e):
    """Does this fact name a street or farm? 1 = a street, 2 = a street and number, 0 = no."""
    best = 0
    for t in (e.site, e.text, (e.place or '').split(',')[0] if (e.place or '').count(',') > 1 else ''):
        t = t.lower()
        if re.search(r'\b\d+[a-z]?\s+([nsew]\.?\s+)?[\w.\' ]{0,30}' + STREET, t):
            return 2
        if re.search(r'\b(street|avenue|boulevard|road|lane)\b|\b(farm|homestead|plantation|ranch)\b', t) and not re.search(
                r'farm (labor|hand|work)|farmer|own|rent|occupation', t):
            best = 1
    return best


def best_place(person, gaz):
    """The town (or county) with this person's most dated records, plus the years there and any address."""
    dated, any_, addr, towns = defaultdict(list), Counter(), Counter(), set()
    for e in person.events:
        if not e.place:
            continue
        town, county, _ = gaz.find(e.place)
        spot = town or county
        if not spot:
            continue
        any_[spot] += 1
        addr[spot] = max(addr[spot], address(e))
        if town:
            towns.add(spot)
        if e.span and e.span.year:
            dated[spot].append(e.span.year)
    if not any_:
        return None

    def rank(s):
        ys = dated[s]
        return len(ys), (max(ys) - min(ys)) if ys else 0, s in towns, any_[s], s
    top = max(any_, key=rank)
    return top, dated[top], addr[top]


def places_check(people, gaz, maps):
    """people: named direct ancestors who've died. maps: place -> True, False, or missing when nobody has looked."""
    spots = {}
    for p in people:
        b = best_place(p, gaz)
        if b:
            spots[p.id] = b
    table = defaultdict(lambda: [0, [], 0])
    for top, years, addr in spots.values():
        table[top][0] += 1
        table[top][1] += years
        table[top][2] += addr > 0
    return verdict(len(people), {k: (v[0], v[2]) for k, v in table.items()}, maps) | {
        'places': sorted(((k, v[0], v[2], min(v[1], default=None), max(v[1], default=None)) for k, v in table.items()), key=lambda r: (-r[1], r[0]))}


def verdict(named, table, maps):
    """The old one-town rule, which the plan no longer uses. table: place -> (people, people whose street or farm we know)."""
    n = sum(v[0] for v in table.values())
    order = sorted(table, key=lambda k: (-table[k][0], k))
    q1 = bool(named) and n / named >= .5
    q2 = bool(n) and sum(table[k][0] for k in order[:4]) / n >= .5
    big = [k for k in order if n and table[k][0] / n >= .25]
    street = [k for k in big if table[k][1] >= 3 and table[k][1] / table[k][0] >= .25]
    land = [k for k in street if maps.get(k)]
    waiting = [k for k in street if k not in maps]
    if not (q1 and q2 and big):
        answer = 'fanlight'
    elif land:
        answer = 'one town' if table[land[0]][0] / n > .5 else 'several towns'
    elif waiting:
        answer = 'depends on the maps'
    else:
        answer = 'fanlight, only the streets are missing' if not street else 'fanlight'
    return {'named': named, 'placed': n, 'q1': q1, 'q2': q2, 'top4': sum(table[k][0] for k in order[:4]), 'big': big, 'street': street,
            'land': land, 'answer': answer}
