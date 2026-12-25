# Pieces of held pictures: a strip, a corner or rows joined together, found by their contents at any size or angle.
#   LIST=1 node check-pages.mjs <site> <data> <repo> > list.json ; python check-strips.py list.json <cache folder> [--only names.txt]
# A piece that also shows on a cleared picture is fine there. Whatever only the held picture can explain is not.
# It runs light on purpose: one worker, one source picture in memory at a time, small copies in the cache. It stops itself over 1 GB.
import sys, os, json, re, time, resource, hashlib
import numpy as np, cv2
cv2.setNumThreads(1)
LIST, CACHE = sys.argv[1:3]; os.makedirs(CACHE, mode=0o700, exist_ok=True)
ONLY = set(open(sys.argv[4]).read().split()) if len(sys.argv) > 4 and sys.argv[3] == '--only' else None
J = json.load(open(LIST)); LIMIT = 0.93  # the run that starts the others needs a little too, and together they stay under 1 GB
HELD, CLEAR = (3600, 12000), (2000, 2600)  # how large a copy and how many points: held pages are kept finer, so a small piece of one still has something to match
def memory():
    gb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e9
    if gb > LIMIT: print(f'WRONG stopped at {gb:.2f} GB of memory, so nothing is proved'); sys.exit(2)
    return gb

def grey(f, cap):
    g = cv2.imdecode(np.fromfile(f, np.uint8), cv2.IMREAD_GRAYSCALE)  # turned upright by its own note, like the site does
    if g is None: return None
    k = cap / max(g.shape); return cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else g
SIFT = cv2.SIFT_create(contrastThreshold=0.02)
def feats(g, n, tile=800, lap=80):
    """The strongest points. In tiles, since the finder needs about 45 times a picture's own size in memory."""
    P, D, S = [], [], []; h, w = g.shape
    for y in range(0, max(1, h - lap), tile):
        for x in range(0, max(1, w - lap), tile):
            y0, x0 = max(0, y - lap), max(0, x - lap); k, d = SIFT.detectAndCompute(g[y0:y + tile + lap, x0:x + tile + lap], None)
            for q, e in zip(k, d if d is not None else []):
                px, py = q.pt[0] + x0, q.pt[1] + y0
                if x <= px < x + tile and y <= py < y + tile: P.append((px, py)); D.append(e.astype(np.uint8)); S.append(q.response)
    if not P: return np.zeros((0, 2), np.float32), np.zeros((0, 128), np.float32)
    best = np.argsort(S)[::-1][:n]; return np.float32(P)[best], np.array(D)[best].astype(np.float32)
def source(x, kind=None):
    """A picture's small copy and its points, from the cache: about 0.6 MB each."""
    big, most = kind or CLEAR; c = f"{CACHE}/{x['sum'][:24]}-{big}.npz"
    if not os.path.exists(c):
        g = grey(x['at'], big); p, d = feats(g, most); t = c + '.new.npz'
        np.savez_compressed(t, g=cv2.imencode('.jpg', g, [cv2.IMWRITE_JPEG_QUALITY, 60])[1], p=p, d=d.astype(np.uint8)); os.replace(t, c)
    with np.load(c) as z: g, p, d = cv2.imdecode(z['g'], 0), z['p'].astype(np.float32), z['d'].astype(np.float32)
    f = cv2.FlannBasedMatcher(dict(algorithm=1, trees=4), dict(checks=48)); f.add([d]); f.train() if len(d) >= 8 else None; return g, p, d, f # sorted once, then asked by all ten

def crisp(g): g = g.astype(np.float32); return g - cv2.GaussianBlur(g, (0, 0), 6)
def box(a, n): return cv2.boxFilter(a, -1, (n, n), normalize=True)
W = 25
def shown(p, src, M):
    """Where picture p shows the same ink as src, once src is laid over it. M goes from p to src."""
    h, w = p.shape; k = float(np.hypot(M[0, 0], M[1, 0])); s = src
    if k > 1.3: s = cv2.resize(src, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA); M = M / k
    q = cv2.warpAffine(s, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=0)
    on = cv2.warpAffine(np.full(s.shape, 255, np.uint8), M, (w, h), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)
    a, b = crisp(cv2.GaussianBlur(p, (0, 0), 1)), crisp(cv2.GaussianBlur(q, (0, 0), 1))
    ma, mb = box(a, W), box(b, W); va, vb = box(a * a, W) - ma * ma, box(b * b, W) - mb * mb
    r = (box(a * b, W) - ma * mb) / np.sqrt(np.maximum(va, 4) * np.maximum(vb, 4))
    return (r > 0.6) & (on > 0)
def ink(p):
    a = crisp(cv2.GaussianBlur(p, (0, 0), 1)); m = box(a, W); return box(a * a, W) - m * m > 30
def line_up(p, pf, src):
    """Every place p lines up with this picture. More than one when rows were joined."""
    g, sp, sd, finder = src; pp, pd = pf; out = np.zeros(p.shape, bool); best = 0
    if len(pd) < 8 or len(sd) < 8: return out, 0
    m = finder.knnMatch(pd, k=2)
    a = np.array([(x[0].queryIdx, x[0].trainIdx) for x in m if len(x) == 2 and x[0].distance < 0.8 * x[1].distance]).reshape(-1, 2)
    for _ in range(6):
        if len(a) < 6: break
        M, ok = cv2.estimateAffinePartial2D(pp[a[:, 0]], sp[a[:, 1]], method=cv2.RANSAC, ransacReprojThreshold=5, maxIters=3000, confidence=0.995)
        n = int(ok.sum()) if M is not None else 0
        if n < 6: break
        k = float(np.hypot(M[0, 0], M[1, 0]))
        if 0.1 < k < 12: out |= shown(p, g, M); best = max(best, n)
        a = a[ok.ravel() == 0]
    return out, best

def solid(m): return cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((13, 13), np.uint8)).astype(bool)
def load(p):
    g = grey(p['at'], 1200)
    if g is None: return None
    raw, k = g, min(4.0, 160 / min(g.shape)); g = g if k <= 1 else cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)  # a thin strip is made larger, so its ink has points to find
    return dict(rel=p['rel'], at=p['at'], raw=raw, g=g, pf=feats(g, 800), there=ink(g), hits=[], fine=None, by=[])

DATA = J['held'][0]['at'].split('/dewey-ancestry-data/')[0] + '/dewey-ancestry-data'
def claims(rels):
    """Each strip that says where it's from, cut again from that picture and compared by its ink. Gives back {file: (id, how alike, cleared?)}."""
    finds = json.load(open(DATA + '/finds/finds.json')); where = {}; out = {}; go = {x['sum'] for x in J['may']}
    for x in finds['items'] + [y for q in finds.get('sections', []) for y in (q.get('named') or []) + ((q.get('census') or {}).get('pages') or [])]:
        if x.get('file'): where[x['id']] = os.path.join(DATA, 'finds', x['file'])
    sites = {p['at'][:-len(p['rel'])] for p in J['build']}; wanted = {}
    def walk(v, d):
        if isinstance(v, list): [walk(w, d) for w in v]
        elif isinstance(v, dict):
            if isinstance(v.get('picture'), str): [wanted.setdefault(d + z['src'], []).append((v['picture'], c['at'])) for c in v.get('cuts') or [] for z in c['sizes']]
            [walk(w, d) for w in v.values()]
    for site in sites:
        for d, _, fs in os.walk(site + 'parts'):
            if os.path.isdir(d + '/cuts'): [walk(json.load(open(f'{d}/{f}')), d + '/') for f in fs if f.endswith('.json')]
    by = {}
    for rel, at in rels:
        for i, box in wanted.get(at, []): by.setdefault(i, []).append((rel, at, box))
    for i, l in by.items():
        f = where.get(i); g = grey(f, 1e9) if f and os.path.exists(f) else None
        ok = g is not None and hashlib.sha256(open(f, 'rb').read()).hexdigest() in go
        for rel, at, (x, y, w, h) in l:
            if g is None: out[rel] = (i, 0, False); continue
            H, W_ = g.shape; a = g[round(y * H):round((y + h) * H), round(x * W_):round((x + w) * W_)]; b = grey(at, 1e9); a = cv2.resize(a, b.shape[::-1], interpolation=cv2.INTER_AREA)
            a, b = crisp(a), crisp(b); r = float((a * b).sum() / np.sqrt(max(1, (a * a).sum()) * max(1, (b * b).sum()))); was = out.get(rel); out[rel] = (i, r, ok) if not was or r > was[1] else was
        del g; memory()
    return out
def exact(raw, x):
    """A thin strip isn't shrunk, so it's looked for in the scan at its own size, a tile at a time."""
    g = grey(x['at'], 1e9); h, w = raw.shape; best = 0
    if h > g.shape[0] or w > g.shape[1]: return 0
    t = cv2.GaussianBlur(raw, (0, 0), 1)
    for y in range(0, g.shape[0] - h + 1, 1500):
        for z in range(0, g.shape[1] - w + 1, 1500): best = max(best, float(cv2.matchTemplate(cv2.GaussianBlur(g[y:y + 1500 + h, z:z + 1500 + w], (0, 0), 1), t, cv2.TM_CCOEFF_NORMED).max()))
    return best

def go(*more):
    """One short run at a time. What it used is handed back when it ends, which one long run never does."""
    import subprocess
    r = subprocess.run([sys.executable, '-u', __file__, LIST, CACHE, *more], capture_output=True, text=True); return r.returncode, r.stdout + r.stderr
def all_of_it():
    t0 = time.time(); todo = {}; lines = {}; worst = 0; code = 0
    n = len(J['held']) + len(J['may'])
    for a in range(0, n, 6):
        c, o = go('--cache', f'{a}:{a + 6}')
        if c: print(o, 'WRONG the small copies could not be made'); sys.exit(2)
    print(f'{n} small copies ready, {time.time() - t0:.0f} s', flush=True)
    for p in J['build']:
        if p['traced']: continue
        m = re.match(r'(.*?)(?:-(\d+))?(\.\w+)$', p['rel']); k = todo.get(m[1])
        if not k or int(m[2] or 0) > k[0]: todo[m[1]] = (int(m[2] or 0), p)
    names = [p['rel'] for _, p in sorted(todo.values(), key=lambda x: ('/cuts/' not in x[1]['rel'], os.path.getsize(x[1]['at'])))]; done = 0
    for a in range(0, len(names), 10):
        f = f'{CACHE}/only.txt'; open(f, 'w').write('\n'.join(names[a:a + 10])); c, o = go('--only', f)
        head = re.search(r'inside (\d+) made ones.*?([\d.]+) GB', o)
        if c not in (0, 1) or not head: print(o, f'WRONG a run stopped early, so nothing is proved: {names[a:a + 10]}'); sys.exit(2)
        done += int(head[1]); worst = max(worst, float(head[2])); code |= c
        for l in o.splitlines()[1:]: lines.setdefault(l, 0)
        print(f'{done} of {len(names)}, {time.time() - t0:.0f} s, {worst:.2f} GB at most' + (', SOMETHING IS WRONG' if code else ''), flush=True)
    for l in sorted(lines): print(l)
    if done != len(names): print(f'WRONG only {done} of {len(names)} were looked at'); code = 1
    print('ALL FINE' if not code else 'STOP'); sys.exit(code)

if __name__ == '__main__':
    if len(sys.argv) > 4 and sys.argv[3] == '--cache':
        a, b = map(int, sys.argv[4].split(':'))
        for x, kind in ([(x, HELD) for x in J['held']] + [(x, CLEAR) for x in J['may']])[a:b]: source(x, kind)
        memory(); sys.exit(0)
    if ONLY is None: all_of_it()
    t0 = time.time(); groups = {}
    for p in J['build']:
        if p['traced']: continue
        m = re.match(r'(.*?)(?:-(\d+))?(\.\w+)$', p['rel']); k = groups.get(m[1])
        if not k or int(m[2] or 0) > k[0]: groups[m[1]] = (int(m[2] or 0), p)
    todo = [p for _, p in sorted(groups.values(), key=lambda x: x[1]['rel']) if ONLY is None or p['rel'] in ONLY]
    unread, thin, bad, also, faint, few, blank = [], [], [], {}, [], {}, []
    said = claims([(p['rel'], p['at']) for p in todo if '/cuts/' in p['rel']])
    # Ten made pictures at a time. Each held one is read once per ten, compared, and let go. Then the cleared ones, only for those that matched.
    for at in range(0, len(todo), 10):
        some = []
        for p in todo[at:at + 10]:
            q = load(p)
            if q is None: unread.append(p['rel']); continue
            if q['raw'].std() < 0.5: # one flat color. There's nothing on it to compare, and a flat picture 'matches' everything. Its see-through layer has to be flat too
                c = cv2.imdecode(np.fromfile(q['at'], np.uint8), cv2.IMREAD_UNCHANGED); (blank if max(np.atleast_1d(c.reshape(-1, c.shape[2] if c.ndim == 3 else 1).std(0))) < 0.5 else unread).append(p['rel']); continue
            if len(q['pf'][1]) < 60 or q['raw'].size < 40000: faint.append((p['rel'], q['raw']))
            few[p['rel']] = len(q['pf'][1]); some.append(q)
        for x in J['held']:
            src = source(x, HELD)
            for q in some:
                on, n = line_up(q['g'], q['pf'], src)
                if n:
                    on = solid(on & q['there'])
                    if on.sum() > 600: q['hits'].append((x, np.packbits(on), n))
            del src; memory()
        some = [q for q in some if q['hits']]
        for q in some: q['fine'] = np.zeros(q['g'].shape, bool)
        # The cleared pictures of the same people first. Once cleared ones explain everything the held ones showed, the rest can't change the answer.
        def open_still(q):
            fine = cv2.dilate(q['fine'].astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
            return any(solid(np.unpackbits(on, count=fine.size).reshape(fine.shape).astype(bool) & ~fine).sum() > 600 for _, on, _ in q['hits'])
        ids = lambda i: set(re.findall(r'p\d+', i)); near = {t for q in some for x, _, _ in q['hits'] for t in ids(x['id'])}; left_ = list(some)
        for x in sorted(J['may'], key=lambda x: not near & ids(x['id'])):
            if not left_: break
            src = source(x)
            for q in left_:
                on, n = line_up(q['g'], q['pf'], src)
                if n and (on & q['there']).sum() > 600: q['fine'] |= on; q['by'].append(x['id'])
            left_ = [q for q in left_ if open_still(q)]; del src; memory()
        for q in some: # what only a held picture explains, with a little slack round the edges of what's cleared
            fine = cv2.dilate(q['fine'].astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool); found = False
            for x, on, n in q['hits']:
                on = np.unpackbits(on, count=fine.size).reshape(fine.shape).astype(bool); left = solid(on & ~fine)
                if left.sum() > 600: found = True; bad.append((q['rel'], x['id'], x['why'], round(100 * float(left.sum()) / max(1, float(q['there'].sum()))), n))
            if found and not q.get('again'):
                q['again'] = True; bad = [b for b in bad if b[0] != q['rel']]; who = {t for x, _, _ in q['hits'] for t in re.findall(r'p\d+', x['id'])}; found = False
                for x in J['may']:
                    if not who & set(re.findall(r'p\d+', x['id'])): continue
                    g = grey(x['at'], 3600); pt, de = feats(g, 12000); fl = cv2.FlannBasedMatcher(dict(algorithm=1, trees=4), dict(checks=48)); fl.add([de]); on, n = line_up(q['g'], q['pf'], (g, pt, de, fl)) if len(de) >= 8 else (None, 0)
                    if n and (on & q['there']).sum() > 600: q['fine'] |= on; q['by'].append(x['id'])
                    memory()
                fine = cv2.dilate(q['fine'].astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
                for x, on, n in q['hits']:
                    on = np.unpackbits(on, count=fine.size).reshape(fine.shape).astype(bool); left = solid(on & ~fine)
                    if left.sum() > 600: found = True; bad.append((q['rel'], x['id'], x['why'], round(100 * float(left.sum()) / max(1, float(q['there'].sum()))), n))
            if not found:
                for x, _, _ in q['hits']: also.setdefault((x['id'], x['why'], ', '.join(sorted(set(q['by']))[:3])), []).append(q['rel'])
    # Thin and faint ones get a second look at their own size, and one that can't be settled either way is named.
    seen = {r for l in also.values() for r in l} | {b[0] for b in bad}
    for x in J['held'] if faint else []:
        for rel, raw in faint:
            if rel not in seen and (r := exact(raw, x)) > 0.8: thin.append((rel, x['id'], x['why'], r))
        memory()
    for rel, i, why, r in thin:
        c = said.get(rel)
        if c and c[2] and c[1] > 0.8: also.setdefault((i, why, c[0]), []).append(rel)
        else: bad.append((rel, i, why, 100, 0))
    plain = [rel for rel, raw in faint if few[rel] < 60 and rel not in seen and not (said.get(rel, (0, 0, 0))[2] and said[rel][1] > 0.8) and rel not in [t[0] for t in thin]]
    wrongly = [(rel, *c) for rel, c in said.items() if not c[2] or c[1] <= 0.8]; none = [p['rel'] for p in todo if '/cuts/' in p['rel'] and p['rel'] not in said]
    size = sum(os.path.getsize(f'{CACHE}/{f}') for f in os.listdir(CACHE)) / 1e6; n_also = len({r for l in also.values() for r in l})
    print(f"{len(J['held'])} held pictures looked for inside {len(todo)} made ones. {n_also} show a part of a held one that a cleared picture shows too. {len(said)} strips compared with where they say they're from. {time.time() - t0:.0f} s, {memory():.2f} GB of memory at most, cache {size:.0f} MB for {len(os.listdir(CACHE))} pictures")
    for (i, why, by), l in sorted(also.items()): print(f"FINE {i} ({why}): {by} is cleared and is itself a piece of it. In {len(l)}: {' '.join(l[:4])}{' …' if len(l) > 4 else ''}")
    for r in blank: print(f"BLANK {r} is one flat color")
    for r in plain: print(f"LOOK {r} is too plain or thin to settle, so it needs an eye")
    for r in unread: print(f"WRONG {r} can't be read")
    for r in none: print(f"WRONG {r} is a strip nothing in its view asks for")
    for rel, i, r, ok in wrongly: print(f"WRONG {rel} says it's from {i}, " + ("and that isn't cleared" if not ok else f"and its ink isn't that part ({r:.2f} alike)"))
    for rel, i, why, pct, n in bad: print(f"WRONG {rel} has a piece of a held picture: {i} ({why}), {pct}% of its ink")
    sys.exit(1 if bad or unread or none or wrongly else 0)
