"""How the hosted copy differs from the Mac copy, and whether every difference is one we agreed to. host/README.md says more.
    python3 -I host/pair.py <hosted copy> <mac copy> <data folder>
Which pictures and people the rules are about is in the data folder, in site-content/pair-allowed.json, and nothing is compared without it."""
import hashlib, json, os, re, sys

def table(data):
    f = os.path.join(data, 'site-content', 'pair-allowed.json')
    try: t = json.load(open(f, encoding='utf8'))
    except (OSError, ValueError) as e: sys.exit(f"STOP: can't read what's allowed to differ (site-content/pair-allowed.json): {type(e).__name__}")
    lists = all(isinstance(t.get(k), list) and all(isinstance(x, str) and x for x in t[k]) for k in ('held', 'small', 'wed')) if isinstance(t, dict) else False
    if not lists or not t['held'] or type(t.get('markers')) is not int: sys.exit("STOP: site-content/pair-allowed.json doesn't say what's allowed to differ")
    return t

TEXT = ('.html', '.js', '.css', '.json', '.txt', '.svg', '.webmanifest')
sha = lambda p: hashlib.sha1(open(p, 'rb').read()).hexdigest()
text = lambda p: open(p, encoding='utf8', errors='ignore').read()

def used(root):
    """A copy that's built into again keeps its old parts, so follow what the page really loads."""
    every = {os.path.relpath(os.path.join(d, f), root): os.path.join(d, f) for d, _, fs in os.walk(root) for f in fs}; units = {}
    for f in every: units.setdefault('/'.join(f.split('/')[:2]) if f.startswith('parts/') else f, []).append(f)
    seen, todo = set(), [k for k in units if '/' not in k and not k.endswith('.gz')]
    while todo:
        k = todo.pop()
        if k in seen: continue
        seen.add(k); words = set(re.findall(r'[\w.-]+', ' '.join(text(every[f]) for f in units[k] if f.endswith(('.html', '.js', '.css', '.json')))))
        todo += [u for u in units if u not in seen and u.split('/')[-1] in words]
    return {f: every[f] for k in seen for f in units[k] if not f.endswith('.gz')}, every, sorted(set(units) - seen)

def plain(f):
    """A name without the hash of what's inside it."""
    return f if f.startswith('img/') else re.sub(r'-[0-9a-f]{8,}(?=[./])', '-#', re.sub(r'^(assets/[\w.]+?)-[\w-]{8}(\.\w+)$', r'\1-#\2', f))

def walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values(): yield from walk(v)
    elif isinstance(o, list):
        for v in o: yield from walk(v)

def flat(o, p=''):
    if isinstance(o, dict):
        for k, v in o.items(): yield from flat(v, f'{p}/{k}')
    elif isinstance(o, list):
        for i, v in enumerate(o): yield from flat(v, f"{p}/{v['id'] if isinstance(v, dict) and isinstance(v.get('id'), str) else i}")
    else: yield p, o

def files_of(o):
    """Every file one picture has: its sizes, its face, and its lines."""
    at = [x for v in (o, *([o['line']] if isinstance(o.get('line'), dict) else [])) for k in ('sizes', 'face', 'wide', 'strip') for x in (v.get(k) or []) if isinstance(x, dict) and 'src' in x]
    return {os.path.basename(x['src']) for x in at}

def compare(hosted, mac, t):
    held, small, wed = set(t['held']), t['small'], t['wed']; (h, whole, old_h), (m, _, old_m) = used(hosted), used(mac)
    hp, mp = {plain(f): p for f, p in h.items()}, {plain(f): p for f, p in m.items()}; bad, breach = [], []
    data = lambda r: {plain(f): json.load(open(p, encoding='utf8')) for f, p in r.items() if f.startswith('data/') and f.endswith('.json')}
    dh, dm = data(h), data(m)
    if 'data/site.json' not in dh or 'data/site.json' not in dm: sys.exit("STOP: one of the two folders isn't a copy of the site (no data/site.json)")
    pics = lambda r: {o['id']: o for f, p in r.items() if f.endswith('.json') for o in walk(json.load(open(p, encoding='utf8'))) if isinstance(o.get('id'), str) and isinstance(o.get('sizes'), list)}
    a, b = pics(h), pics(m); rh, rm = dh['data/site.json'].get('records', {}), dm['data/site.json'].get('records', {})
    notices = {os.path.basename(rm[k]['src']) for k in small if k in rm}; mine = set().union(*(files_of(o) for d in dm.values() for o in walk(d) if o.get('id') in held))
    # A held picture on the hosted side comes first: by its id, as a small notice, or as the same file under any name. This looks at every file, loaded or not, since they all go up.
    named = sorted(i for i in held if i in a or any(i in text(p) for f, p in whole.items() if f.endswith(TEXT))); breach += named + [f'the small notice of {k}' for k in small if k in rh]
    ours = {sha(p) for f, p in m.items() if os.path.basename(f) in mine or (f.startswith('parts/records') and os.path.basename(f) in notices)}; breach += [f for f, p in sorted(whole.items()) if os.path.getsize(p) and sha(p) in ours]
    if breach: bad.append(f'BREACH: held back, and in the hosted copy: {", ".join(breach)}')
    if set(b) - set(a) != held: bad.append(f'picture ids missing from hosted: {sorted(set(b) - set(a))}')
    if set(a) - set(b): bad.append(f'picture ids only in hosted: {sorted(set(a) - set(b))}')
    marker = lambda f: f.endswith('/hosted-ok') and os.path.getsize(hp[f]) == 0; extra = sorted(set(hp) - set(mp)); marks = sum(map(marker, extra))
    bad += [f'only in hosted: {f}' for f in extra if not marker(f)]
    if marks and marks != t['markers']: bad.append(f"{marks} hosted-ok files are only in hosted, and {t['markers']} is what we agreed")
    bad += [f'only in mac: {f}' for f in sorted(set(mp) - set(hp)) if os.path.basename(f) not in mine and not (f.startswith('parts/records') and os.path.basename(f) in notices)]
    same = lambda f: sha(hp[f]) == sha(mp[f]) or (f == 'index.html' and plain_page(hp[f]) == plain_page(mp[f]))
    bad += [f'different inside: {f}' for f in sorted(set(hp) & set(mp)) if f not in dh and not same(f)]
    fine = lambda q: q == '/hosted' or any(i in q for i in held) or any(f'/{i}/wed/' in q for i in wed) or any(q.startswith(f'/records/{i}/') for i in small)
    for f in sorted(set(dh) & set(dm)):
        x, y = dict(flat(dh[f])), dict(flat(dm[f]))
        bad += [f'{f} {q}: hosted {str(x.get(q))[:60]!r}, mac {str(y.get(q))[:60]!r}' for q in sorted(x.keys() | y.keys()) if x.get(q) != y.get(q) and not fine(q) and plain(f'{x.get(q)}/') != plain(f'{y.get(q)}/')]
    print(f'files loaded: hosted {len(h)}, mac {len(m)}   left over from older builds and not loaded: {len(old_h)} and {len(old_m)}   pictures by id: {len(a)} and {len(b)}')
    return bad

def plain_page(p): return plain(re.sub(r'(<html) data-hosted\b', r'\1', text(p)))

def main():
    if len(sys.argv) != 4: sys.exit(__doc__)
    hosted, mac, t = sys.argv[1], sys.argv[2], table(sys.argv[3])
    print(f"""ALLOWED DIFFERENCES ({t.get('agreed', 'nobody wrote down who agreed')}). Anything else is a finding.
  ONLY IN THE MAC COPY   the held pictures in every size and face: {', '.join(t['held'])}. The small notices of {', '.join(t['small']) or 'nobody'}
  ONLY IN HOSTED         {t['markers']} empty files named hosted-ok, and the bare fact that {' and '.join(t['wed']) or 'nobody'} married
  DIFFERENT IN EACH      the setting that says which copy it is""")
    bad = compare(hosted, mac, t); print('RESULT:', 'clean' if not bad else f'{len(bad)} findings')
    for x in bad[:40]: print('  -', x)
    if len(bad) > 40: print(f'  and {len(bad) - 40} more')
    sys.exit(1 if bad else 0)

if __name__ == '__main__': main()
