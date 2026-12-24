"""Public place names (GeoNames), kept on this Mac. A place from the tree is only printed if it's in here.

Nothing from the tree is sent anywhere: the whole public list is downloaded, then matched locally.
"""
import csv
import io
import json
import os
import re
import unicodedata
import urllib.request
import zipfile

from guard import Label, Place, say

FOLDER = os.path.expanduser('~/Documents/development/projects.nosync/dewey-ancestry-data/public-places')
BASE = 'https://download.geonames.org/export/dump/'
ALIASES = {'usa': 'US', 'united states': 'US', 'united states of america': 'US', 'us': 'US', 'u s a': 'US', 'america': 'US',
           'england': 'GB', 'scotland': 'GB', 'wales': 'GB', 'northern ireland': 'GB', 'united kingdom': 'GB', 'uk': 'GB',
           'great britain': 'GB', 'prussia': 'DE', 'bavaria': 'DE', 'baden': 'DE', 'wurttemberg': 'DE', 'holland': 'NL',
           'netherlands': 'NL', 'the netherlands': 'NL', 'russia': 'RU', 'bohemia': 'CZ', 'czechoslovakia': 'CZ', 'czech republic': 'CZ'}
STATES = dict(zip('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(),
                  'Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Hawaii Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada New_Hampshire New_Jersey New_Mexico New_York North_Carolina North_Dakota Ohio Oklahoma Oregon Pennsylvania Rhode_Island South_Carolina South_Dakota Tennessee Texas Utah Vermont Virginia Washington West_Virginia Wisconsin Wyoming District_of_Columbia'.replace('_', '~').split()))
STATES = {k: v.replace('~', ' ') for k, v in STATES.items()}
COUNTY = r'\b(county|co|parish|borough|census area)$'
TOWNSHIP = r'\b(township|twp|town of|civil parish|ward \d+|ward|district \d+|precinct \d*)\b'


def key(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c)).lower()
    s = re.sub(r"['’.]", '', s)
    s = re.sub(r'\W+', ' ', s).strip()
    return re.sub(r'^st ', 'saint ', re.sub(r'^mt ', 'mount ', s))


def build(folder=FOLDER):
    os.makedirs(folder, exist_ok=True)

    def get(name):
        with urllib.request.urlopen(BASE + name, timeout=300) as r:
            return r.read()
    rows = set()
    for name in ('US', 'cities500'):
        with zipfile.ZipFile(io.BytesIO(get(name + '.zip'))) as z, z.open(name + '.txt') as f:
            for line in io.TextIOWrapper(f, 'utf-8'):
                c = line.rstrip('\n').split('\t')
                # towns and villages, plus US townships
                if c[6] == 'P' or (name == 'US' and c[7] == 'ADM3'):
                    rows.add((c[8], c[10], c[11], c[1], 'town' if c[6] == 'P' else 'township', c[14] or '0'))
    with open(os.path.join(folder, 'towns.tsv'), 'w', newline='') as f:
        csv.writer(f, delimiter='\t').writerows(sorted(rows))
    for name in ('admin1CodesASCII.txt', 'admin2Codes.txt', 'countryInfo.txt'):
        with open(os.path.join(folder, name), 'wb') as f:
            f.write(get(name))
    say('Public place list saved: {:,} towns and townships.', len(rows))


class Gazetteer:
    def __init__(self, folder=FOLDER):
        def table(name):
            with open(os.path.join(folder, name), encoding='utf-8') as f:
                return [line.rstrip('\n').split('\t') for line in f if line.strip() and not line.startswith('#')]
        self.countries, self.country_name = dict(ALIASES), {}
        for c in table('countryInfo.txt'):
            self.countries.setdefault(key(c[4]), c[0])
            self.country_name[c[0]] = c[4]
        self.states, self.state_name = {}, {}
        for code, name, *_ in table('admin1CodesASCII.txt'):
            cc, a1 = code.split('.', 1)
            self.states[cc, key(name)] = a1
            self.state_name[cc, a1] = name
        for ab, name in STATES.items():
            self.states['US', ab.lower()] = ab
        for alias, a1 in (('england', 'ENG'), ('scotland', 'SCT'), ('wales', 'WLS'), ('northern ireland', 'NIR')):
            self.states['GB', alias] = a1
        self.counties, self.county_name = {}, {}
        for code, name, *_ in table('admin2Codes.txt'):
            cc, a1, a2 = code.split('.', 2)
            self.counties.setdefault((cc, a1), {})[re.sub(COUNTY, '', key(name)).strip()] = a2
            self.county_name[cc, a1, a2] = name
        old = os.path.join(folder, 'old-regions.json')      # yours to add: {"XX|old region": "region today"}
        if os.path.exists(old):
            with open(old, encoding='utf-8') as f:
                for was, now in json.load(f).items():
                    cc, was = was.split('|')
                    self.states.setdefault((cc, key(was)), self.states[cc, key(now)])
        self.towns = {}
        for cc, a1, a2, name, sort, pop in table('towns.tsv'):
            k = key(name)
            if sort == 'township':
                k = re.sub(r'^(township|town|city|village|borough) of | (township|town|city|village|borough)$', '', k)
                name = re.sub(r'^(Township|Town|City|Village|Borough) of ', '', name)
            self.towns.setdefault((cc, k), []).append((a1, a2, name, sort, int(pop)))

    def find(self, text):
        """Returns (town, county, region) as public names, each possibly None. Never returns the tree's own text."""
        parts = [p for p in (key(x) for x in re.split(r'[,;]', text or '')) if p]
        if not parts:
            return None, None, None
        cc = None
        if parts[-1] in self.countries and not (len(parts) > 1 and parts[-1] == 'georgia'):
            cc = self.countries[parts[-1]]
            tail = parts.pop()
            if (cc, tail) in self.states:
                parts.append(tail)
        if parts and (cc in (None, 'US')) and ('US', parts[-1]) in self.states:
            cc = 'US'
        if not cc:
            return None, None, None
        a1 = None
        if parts and (cc, parts[-1]) in self.states:
            a1 = self.states[cc, parts.pop()]
        region = Place(', '.join(x for x in (self.state_name.get((cc, a1)), self.country_name.get(cc) if cc != 'US' or not a1 else None) if x))
        if a1 is None and cc == 'US':
            return None, None, region
        a2 = None
        counties = self.counties.get((cc, a1), {})
        if parts:
            bare = re.sub(COUNTY, '', parts[-1]).strip()
            said = bare != parts[-1]
            if bare in counties and (said or len(parts) > 1):
                a2 = counties[bare]
                parts.pop()
            elif said:
                parts.pop()
        best = None
        for p in reversed(parts):
            if re.match(r'\d', p) and not re.match(r'\d+(st|nd|rd|th)? (ward|district|precinct)', p):
                continue
            bare = re.sub(r'\s+', ' ', re.sub(TOWNSHIP, '', p)).strip()
            bare = re.sub(r' city$', '', bare) if (cc, bare) not in self.towns else bare
            hits = [h for h in self.towns.get((cc, bare), []) if (a1 is None or h[0] == a1) and (a2 is None or not h[1] or h[1] == a2)]
            if hits and a1 is None and p != parts[-1] and len({h[0] for h in hits}) > 1:
                continue                    # it names a region we don't know, and more than one region has this town
            if hits:
                township = p != bare or not any(h[3] == 'town' for h in hits)
                best = (max(hits, key=lambda h: (h[3] == 'town', h[4])), township)
                break
        if not best and a2 is None and len(parts) == 1 and parts[0] in counties:
            a2 = counties[parts[0]]
        if best and a2 is None:
            spots = {(h[0], h[1]) for h in hits}
            if len(spots) == 1 or best[0][4] > 0:
                a1, a2 = best[0][0], best[0][1]
        county = self.county_name.get((cc, a1, a2)) if a2 else None
        where = ', '.join(x for x in (self.state_name.get((cc, a1)), self.country_name.get(cc) if cc != 'US' else None) if x)
        county = Place(f'{county}, {where}') if county else None
        town = Place(f'{best[0][2]}, {county or where}') if best and not best[1] else None
        return town, county, region
