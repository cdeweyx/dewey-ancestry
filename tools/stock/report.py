"""Prints the whole stock-take: counts, plus public town and county names with years."""
import datetime
import json
import os
import unicodedata
from collections import Counter

import checks
import home
from gazetteer import Gazetteer
from guard import Label, say
from model import source_kind
from readers import read

L = Label


def yes(x):
    return L('yes' if x else 'no')


def run(path, gaz=None, today=None):
    today = today or datetime.date.today().year
    folder = path if os.path.isdir(path) else os.path.dirname(os.path.abspath(path))
    file = os.path.join(path, 'tree.rmtree') if os.path.isdir(path) else path
    t = read(file)
    gaz = gaz or Gazetteer()
    alive = checks.living(t, today)
    ppl = t.people
    say('WHAT WE HAVE')
    say('People {:,} (women {:,}, men {:,}, not said {:,}). Families {:,}.', len(ppl), *(sum(p.sex == s for p in ppl.values()) for s in 'fm?'), t.families)
    say('Treated as living: {:,}. Died: {:,}. No birth year at all: {:,}. No name: {:,}.', len(alive), len(ppl) - len(alive),
        sum(not p.born for p in ppl.values()), sum(not p.named for p in ppl.values()))
    say('Sources {:,}. Citations {:,}. Different places {:,}. Media {:,}.', len(t.sources), t.citations, t.places, len(t.media))
    say('Notes: {:,}.', sum(t.notes.values()))
    kinds = Counter()
    for p in ppl.values():
        for k in {source_kind(c.title) for c in p.all_cites()} or {'no source'}:
            kinds[k] += 1
    say('\nPeople who have each kind of source:')
    for k, n in kinds.most_common():
        say('  {}: {:,}', L(k), n)
    say('\nSigns we read the file right:')
    for k in sorted(t.checks):
        say('  {}: {:,}', L(k), t.checks[k])

    say('\nMEDIA')
    files = {}
    for d, _, fs in os.walk(os.path.join(folder, 'media')):
        for f in fs:
            files[unicodedata.normalize('NFC', f).lower()] = os.path.join(d, f)
    states = {id(m): checks.file_state(m, files, folder) for m in t.media}
    wanted = {unicodedata.normalize('NFC', os.path.basename(m.path.replace('\\', '/'))).lower() for m in t.media}
    say('Files on disk {:,}. Files nothing in the tree points to: {:,}.', len(files), len(set(files) - wanted))
    for k, n in Counter(states.values()).most_common():
        say('  {}: {:,}', L(k), n)
    pics = Counter(checks.picture_kind(m) for m in t.media)
    say('What they look like, going by where they hang and their titles:')
    for k, n in pics.most_common():
        say('  {}: {:,}', L(k), n)
    say('Attached to:')
    for k, n in Counter(x for m in t.media for x in m.on or {'nothing'}).most_common():
        say('  {}: {:,}', L(k), n)
    photo = {x for m in t.media if states[id(m)] == 'good' and checks.picture_kind(m) == 'photo' for x in m.people}
    prof = {x for m in t.media if states[id(m)] == 'good' for x in m.profile}
    say('People with a likely photo: {:,}. With a main picture set: {:,}.', len(photo), len(prof))

    me = home.saved(folder) if os.path.isdir(path) else None
    how = 'picked on this Mac'
    if me not in ppl:
        same = home.from_this_mac(t)
        me, how = (same[0], 'matched to this Mac\'s account name') if len(same) == 1 else (t.home, 'the file\'s own starting person')
    if me not in ppl:
        say('\nNo starting person. Run: stock.py me <folder>')
        return
    say('\nSTARTING PERSON: {}. Same as the file\'s own: {}. Living: {}.', L(how), yes(me == t.home), yes(me in alive))

    say('\nDIRECT ANCESTORS')
    anc = checks.ancestors(t, me)
    deep = checks.ancestors(t, me, deep=60)
    up, several = checks.parents(t)
    links = [k for c in [me, *anc] if c == me or anc[c] < checks.GENERATIONS for k in up.get(c, [])]
    level = {(k.child, k.parent): checks.proof(t, k) for k in t.links}
    for g in range(1, checks.GENERATIONS + 1):
        row = [x for x in anc if anc[x] == g]
        say('  Generation {}: {} of {} known, {} named, {} living, {} with a likely photo, {} with a street or farm', g, len(row), 2 ** g,
            sum(ppl[x].named for x in row), sum(x in alive for x in row), sum(x in photo for x in row),
            sum(any(checks.address(e) for e in ppl[x].events) for x in row))
    say('Farthest back: {} generations, {:,} direct ancestors in all.', max(deep.values(), default=0), len(deep))

    say('\nPARENT LINKS')
    say('                                                   first 5 generations    whole tree')
    for i, name in enumerate(checks.PROOF):
        say('  {:<52}{:>6}{:>18,}', L(name), sum(level[k.child, k.parent] == i for k in links), sum(v == i for v in level.values()))
    for scope, ks in (('first 5 generations', links), ('whole tree', t.links)):
        odd = Counter(x for k in ks for x in checks.impossible(t, k))
        say('Dates that can\'t both be right, {}: {} links.', L(scope), sum(bool(checks.impossible(t, k)) for k in ks))
        for k, n in odd.items():
            say('    {}: {}', L(k), n)
    say('More than one set of birth parents: {} in the first 5 generations, {} in the tree. Loops: {}.',
        len(several & {me, *anc}), len(several), checks.loops(t))

    maps = {}
    try:
        with open(os.path.join(folder, '..', 'maps.json')) as f:
            maps = json.load(f)
    except OSError:
        pass
    # A living person knows their own parents, and their records are private, so those links don't need one.
    backed = checks.ancestors(t, me, follow=lambda k: k.child in alive or level[k.child, k.parent] <= 2)
    for title, group in (('EVERY LINK', anc), ('ONLY LINKS WITH A RECORD BEHIND THEM', backed)):
        dead = [ppl[x] for x in group if x not in alive and ppl[x].named]
        r = checks.places_check(dead, gaz, maps)
        say('\nPLACES CHECK, {}', L(title))
        say('Named ancestors who\'ve died: {}. With a town or county: {} (at least half: {}).', r['named'], r['placed'], yes(r['q1']))
        say('In the top four places: {} of {} (at least half: {}).', r['top4'], r['placed'], yes(r['q2']))
        say('Places with a quarter of everyone: {}. With enough streets or farms too: {}. With maps checked and good: {}.', len(r['big']), len(r['street']), len(r['land']))
        for k, n, a, lo, hi in r['places'][:14]:
            say('  {}: {} people, {} with a street or farm, {} to {}', k, n, a, lo, hi)
        say('  other places: {}', max(0, len(r['places']) - 14))
        say('Answer: {}', L(r['answer']))
        counties = Counter()
        for p in dead:
            spots = Counter(c for e in p.events for c in [gaz.find(e.place)[1]] if c)
            if spots:
                counties[max(spots, key=lambda c: (spots[c], c))] += 1
        say('The same people by county (top four hold {}):', sum(n for _, n in counties.most_common(4)))
        for c, n in counties.most_common(8):
            say('  {}: {}', c, n)
        ever = Counter(c for p in dead for c in {gaz.find(e.place)[1] for e in p.events} if c)
        say('Kindest reading, everyone who was ever recorded there:')
        for c, n in ever.most_common(8):
            say('  {}: {}', c, n)
        state = Counter(c for p in dead for c in {gaz.find(e.place)[2] for e in p.events} if c)
        say('Ever recorded in each state or country:')
        for c, n in state.most_common(8):
            say('  {}: {}', c, n)
        say('People with only one dated record in a known town or county: {}', sum(sum(1 for e in p.events if e.span and any(gaz.find(e.place)[:2])) == 1 for p in dead))
    bad = Counter()
    for x in anc:
        for e in ppl[x].events:
            if x not in alive and e.place:
                bad['matched a town' if gaz.find(e.place)[0] else 'matched a county' if gaz.find(e.place)[1] else 'state or country only' if gaz.find(e.place)[2] else 'not recognized'] += 1
    say('\nHow the ancestors\' place names matched the public list:')
    for k, n in bad.most_common():
        say('  {}: {}', L(k), n)
    near = {p.id for p in ppl.values() if p.id not in alive} - set(anc)
    wide, years = Counter(), {}
    for x in near:
        b = checks.best_place(ppl[x], gaz)
        if b:
            wide[b[0]] += 1
            years.setdefault(b[0], []).extend(b[1])
    say('\nEVERYONE ELSE WHO\'S DIED: {:,} people, {:,} with a town or county', len(near), sum(wide.values()))
    for k, n in wide.most_common(12):
        say('  {}: {} people, {} to {}', k, n, min(years[k], default=None), max(years[k], default=None))
