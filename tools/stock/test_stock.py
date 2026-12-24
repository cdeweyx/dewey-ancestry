"""Everyone in here is made up. Builds the Merrows as a RootsMagic file and as a GEDCOM, then checks both.

Run: python3 test_stock.py
"""
import contextlib
import io
import os
import sqlite3
import subprocess
import sys
import tempfile
import unittest

import checks
import guard
import home
import report
from gazetteer import Gazetteer
from model import Span, rm_date, source_kind, words_date
from readers import read

HERE = os.path.dirname(os.path.abspath(__file__))
TOWN = 'Lancaster, Fairfield, Ohio, USA'
CENSUS, TREES, BIRTHS = '1900 United States Federal Census', 'Ancestry Family Trees', 'Ohio, U.S., Births and Christenings Index'
# id: (given, surname, sex, born, died, father, mother)
PEOPLE = {
    1: ('Quillon', 'Merrow', 0, 1990, None, 2, 3), 2: ('Ansgar', 'Merrow', 0, 1960, None, 4, 5), 3: ('Tamsin', 'Overbeck', 1, 1962, None, None, None),
    4: ('Corwin', 'Merrow', 0, 1925, 1999, 6, 7), 5: ('Isolde', 'Fennimore', 1, 1930, 2004, None, None), 6: ('Thaddeus', 'Merrow', 0, 1895, 1960, 8, 9),
    7: ('Philippa', 'Grantley', 1, 1898, 1970, None, None), 8: ('Barnabas', 'Merrow', 0, 1860, 1920, None, None), 9: ('Hepzibah', 'Stroud', 1, 1868, 1890, None, None),
    10: ('Lucasta', 'Merrow', 1, None, None, 8, 9),   # nobody knows when: her parents are old, but she stays "living"
}
NAMES = {w.lower() for p in PEOPLE.values() for w in p[:2]} | {'merrow farm', 'secret note', 'merrow family.jpg'}
FACTS = [  # person, fact, year, place, detail, source, page
    (6, 'Census', 1900, TOWN, '', CENSUS, 'Year: 1900; Census Place: Lancaster; Page: 4'), (8, 'Census', 1900, TOWN, '', CENSUS, 'Year: 1900; Census Place: Lancaster; Page: 4'),
    (4, 'Residence', 1940, TOWN, '212 Mulberry Street', None, ''), (4, 'Birth', None, '', '', TREES, ''), (6, 'Residence', 1930, TOWN, '9 Broad St', None, ''),
    (7, 'Residence', 1930, TOWN, '9 Broad St', None, ''), (5, 'Residence', 1950, 'Merrow Farm, Hocking Township, Fairfield, Ohio', '', BIRTHS, 'p. 1'),
    (9, 'Residence', 1880, 'Hepzibah Stroud place, nowhere', '', None, ''),
]


def rm_file(path):
    db = sqlite3.connect(path)
    db.create_collation('RMNOCASE', lambda a, b: (a.lower() > b.lower()) - (a.lower() < b.lower()))
    db.executescript('''
    CREATE TABLE ConfigTable(RecID INTEGER PRIMARY KEY, RecType INTEGER, Title TEXT, DataRec BLOB);
    CREATE TABLE PersonTable(PersonID INTEGER PRIMARY KEY, Sex INTEGER, ParentID INTEGER, SpouseID INTEGER, Living INTEGER, Note TEXT);
    CREATE TABLE NameTable(NameID INTEGER PRIMARY KEY, OwnerID INTEGER, Surname TEXT COLLATE RMNOCASE, Given TEXT COLLATE RMNOCASE, IsPrimary INTEGER, BirthYear INTEGER, DeathYear INTEGER);
    CREATE TABLE FamilyTable(FamilyID INTEGER PRIMARY KEY, FatherID INTEGER, MotherID INTEGER, ChildID INTEGER, Note TEXT);
    CREATE TABLE ChildTable(RecID INTEGER PRIMARY KEY, ChildID INTEGER, FamilyID INTEGER, RelFather INTEGER, RelMother INTEGER);
    CREATE TABLE EventTable(EventID INTEGER PRIMARY KEY, EventType INTEGER, OwnerType INTEGER, OwnerID INTEGER, PlaceID INTEGER, SiteID INTEGER, Date TEXT, SortDate BIGINT, Details TEXT, Note TEXT);
    CREATE TABLE PlaceTable(PlaceID INTEGER PRIMARY KEY, PlaceType INTEGER, Name TEXT COLLATE RMNOCASE, MasterID INTEGER);
    CREATE TABLE FactTypeTable(FactTypeID INTEGER PRIMARY KEY, OwnerType INTEGER, Name TEXT);
    CREATE TABLE SourceTable(SourceID INTEGER PRIMARY KEY, Name TEXT COLLATE RMNOCASE, Comments TEXT);
    CREATE TABLE CitationTable(CitationID INTEGER PRIMARY KEY, SourceID INTEGER, CitationName TEXT, Fields BLOB, Comments TEXT);
    CREATE TABLE CitationLinkTable(LinkID INTEGER PRIMARY KEY, CitationID INTEGER, OwnerType INTEGER, OwnerID INTEGER);
    CREATE TABLE MultimediaTable(MediaID INTEGER PRIMARY KEY, MediaType INTEGER, MediaPath TEXT, MediaFile TEXT, Caption TEXT, Description TEXT, URL TEXT);
    CREATE TABLE MediaLinkTable(LinkID INTEGER PRIMARY KEY, MediaID INTEGER, OwnerType INTEGER, OwnerID INTEGER, IsPrimary INTEGER);
    INSERT INTO FactTypeTable VALUES(1,0,'Birth'),(2,0,'Death'),(18,0,'Census'),(29,0,'Residence');
    INSERT INTO SourceTable VALUES(1,'%s',''),(2,'%s',''),(3,'%s','');''' % (CENSUS, TREES, BIRTHS))
    db.execute("INSERT INTO ConfigTable VALUES(1,1,'',?)", (b'\xef\xbb\xbf<Root><Version>11000</Version><RootPerson>4</RootPerson></Root>',))
    fam = {}
    for i, (g, s, x, b, d, f, m) in PEOPLE.items():
        if (f or m) and (f, m) not in fam:
            fam[f, m] = len(fam) + 1
            db.execute('INSERT INTO FamilyTable VALUES(?,?,?,?,?)', (fam[f, m], f or 0, m or 0, i, ''))
        db.execute('INSERT INTO PersonTable VALUES(?,?,?,0,?,?)', (i, x, fam.get((f, m), 0), d is None, 'secret note'))
        db.execute('INSERT INTO NameTable VALUES(?,?,?,?,1,?,?)', (i, i, s, g, b or 0, d or 0))
        if f or m:
            db.execute('INSERT INTO ChildTable(ChildID,FamilyID,RelFather,RelMother) VALUES(?,?,0,0)', (i, fam[f, m]))
        for kind, y in ((1, b), (2, d)):
            if y:
                db.execute('INSERT INTO EventTable(EventType,OwnerType,OwnerID,PlaceID,SiteID,Date,SortDate,Details,Note) VALUES(?,0,?,0,0,?,0,?,?)', (kind, i, f'D.+{y}0412..+00000000..', '', ''))
    places, src = {}, {CENSUS: 1, TREES: 2, BIRTHS: 3}
    for who, fact, y, place, detail, s, page in FACTS:
        if place and place not in places:
            places[place] = len(places) + 1
            db.execute('INSERT INTO PlaceTable VALUES(?,0,?,0)', (places[place], place))
        e = db.execute('INSERT INTO EventTable(EventType,OwnerType,OwnerID,PlaceID,SiteID,Date,SortDate,Details,Note) VALUES(?,0,?,?,0,?,0,?,?)',
                       ({'Census': 18, 'Residence': 29, 'Birth': 1}[fact], who, places.get(place, 0), f'D.+{y}0000..+00000000..' if y else '.', detail, '')).lastrowid
        if s:
            c = db.execute('INSERT INTO CitationTable(SourceID,CitationName,Fields,Comments) VALUES(?,?,?,?)', (src[s], 'Merrow', f'<Root><Fields><Field><Name>Page</Name><Value>{page}</Value></Field></Fields></Root>'.encode(), '')).lastrowid
            db.execute('INSERT INTO CitationLinkTable(CitationID,OwnerType,OwnerID) VALUES(?,2,?)', (c, e))
    pics = [('Merrow Family.jpg', 'Thaddeus Merrow', 0, 6, 1), ('gone.jpg', 'Philippa', 0, 7, 0), ('empty.jpg', 'Corwin', 0, 4, 0), ('c1900.jpg', '1900 Census', 4, 1, 0), ('stone.jpg', 'Barnabas headstone', 0, 8, 0)]
    for i, (f, cap, kind, who, main) in enumerate(pics, 1):
        db.execute('INSERT INTO MultimediaTable VALUES(?,1,?,?,?,?,?)', (i, '?', f, cap, '', ''))
        db.execute('INSERT INTO MediaLinkTable(MediaID,OwnerType,OwnerID,IsPrimary) VALUES(?,?,?,?)', (i, kind, who, main))
    db.commit()
    db.close()
    folder = os.path.join(os.path.dirname(path), 'media')
    os.makedirs(folder)
    for f, data in (('Merrow Family.jpg', b'\xff\xd8\xff' + b'0' * 99 + b'\xff\xd9'), ('empty.jpg', b''), ('c1900.jpg', b'<html>sorry</html>'), ('stone.jpg', b'\xff\xd8\xff' + b'0' * 99 + b'\xff\xd9')):
        with open(os.path.join(folder, f), 'wb') as o:
            o.write(data)


def ged_file(path):
    out = ['0 HEAD', '1 CHAR UTF-8', '0 @S1@ SOUR', f'1 TITL {CENSUS}', '0 @S2@ SOUR', f'1 TITL {TREES}', '0 @S3@ SOUR', f'1 TITL {BIRTHS}']
    sid, fam = {CENSUS: '@S1@', TREES: '@S2@', BIRTHS: '@S3@'}, {}
    for i, (g, s, x, b, d, f, m) in PEOPLE.items():
        out += [f'0 @I{i}@ INDI', f'1 NAME {g} /{s}/', f'1 SEX {"MF"[x]}']
        out += [z for t, y in (('BIRT', b), ('DEAT', d)) if y for z in (f'1 {t}', f'2 DATE 12 APR {y}')]
        for who, fact, y, place, detail, src, page in FACTS:
            if who == i:
                out += [f'1 {dict(Census="CENS", Residence="RESI", Birth="BIRT")[fact]} {detail}'.rstrip()]
                out += ([f'2 DATE {y}'] if y else []) + ([f'2 PLAC {place}'] if place else [])
                out += [f'2 SOUR {sid[src]}', f'3 PAGE {page}', '3 _APID 1,7602::1'] if src else []
        if f or m:
            fam.setdefault((f, m), []).append(i)
            out.append(f'1 FAMC @F{list(fam).index((f, m)) + 1}@')
    for n, ((f, m), kids) in enumerate(fam.items(), 1):
        out += [f'0 @F{n}@ FAM'] + ([f'1 HUSB @I{f}@'] if f else []) + ([f'1 WIFE @I{m}@'] if m else []) + [f'1 CHIL @I{k}@' for k in kids]
    with open(path, 'w', encoding='utf-8-sig') as f:
        f.write('\n'.join(out + ['0 TRLR']))


def small_gazetteer(folder):
    files = {'countryInfo.txt': 'US\tUSA\t840\tUS\tUnited States\nIE\tIRL\t372\tEI\tIreland\n', 'admin1CodesASCII.txt': 'US.OH\tOhio\tOhio\t1\nUS.PA\tPennsylvania\tPennsylvania\t2\nIE.X1\tNorthshire\tNorthshire\t8\nIE.X2\tSouthshire\tSouthshire\t9\n',
             'admin2Codes.txt': 'US.OH.045\tFairfield County\tFairfield County\t3\nUS.PA.071\tLancaster County\tLancaster County\t4\n',
             'towns.tsv': 'US\tOH\t045\tLancaster\ttown\t40000\nUS\tPA\t071\tLancaster\ttown\t58000\nUS\tOH\t045\tTownship of Hocking\ttownship\t0\nIE\tX1\t\tMerrowby\ttown\t900\nIE\tX2\t\tMerrowby\ttown\t50\n',
             'old-regions.json': '{"IE|Oldshire": "Southshire"}'}
    for n, text in files.items():
        with open(os.path.join(folder, n), 'w') as f:
            f.write(text)
    return Gazetteer(folder)


class Stock(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.rm, cls.ged = os.path.join(cls.tmp.name, 'rm'), os.path.join(cls.tmp.name, 'merrow.ged')
        os.makedirs(cls.rm)
        rm_file(os.path.join(cls.rm, 'tree.rmtree'))
        ged_file(cls.ged)
        cls.gaz = small_gazetteer(cls.tmp.name)
        cls.trees = [read(os.path.join(cls.rm, 'tree.rmtree')), read(cls.ged)]

    def test_both_files_give_the_same_tree(self):
        for t in self.trees:
            self.assertEqual((len(t.people), t.families, len(t.links), len(t.sources), t.citations), (10, 4, 10, 3, 4))  # five children, two parents each

    def test_living(self):
        for t, pre in zip(self.trees, ('', '@I')):
            got = {int(str(x).strip('@I')) for x in checks.living(t, 2026)}
            self.assertEqual(got, {1, 2, 3, 10})

    def test_ancestors(self):
        t = self.trees[0]
        self.assertEqual(checks.ancestors(t, 1), {2: 1, 3: 1, 4: 2, 5: 2, 6: 3, 7: 3, 8: 4, 9: 4})
        self.assertEqual(checks.loops(t), 0)

    def test_proof_and_dates(self):
        for t in self.trees:
            by = {(int(str(k.child).strip('@I')), int(str(k.parent).strip('@I'))): k for k in t.links}
            self.assertEqual(checks.proof(t, by[6, 8]), 0)
            self.assertEqual(checks.proof(t, by[4, 6]), 4)
            self.assertEqual(checks.proof(t, by[2, 4]), 5)
            self.assertEqual(checks.impossible(t, by[6, 9]), {'born after the parent died'})
            self.assertEqual(checks.impossible(t, by[4, 6]), set())

    def test_media(self):
        files = {f.lower(): os.path.join(self.rm, 'media', f) for f in os.listdir(os.path.join(self.rm, 'media'))}
        m = self.trees[0].media
        self.assertEqual([checks.file_state(x, files, '') for x in m], ['good', 'missing', 'empty', 'not a picture', 'good'])
        self.assertEqual([checks.picture_kind(x) for x in m], ['photo', 'photo', 'photo', 'record', 'grave'])

    def test_places(self):
        f = self.gaz.find
        self.assertEqual(f(TOWN)[0], 'Lancaster, Fairfield County, Ohio')
        self.assertEqual(f('Lancaster, Pennsylvania')[0], 'Lancaster, Lancaster County, Pennsylvania')
        self.assertEqual(f('Merrow Farm, Hocking Township, Fairfield, Ohio')[:2], (None, 'Fairfield County, Ohio'))
        self.assertEqual(f('Fairfield County, Ohio, USA')[:2], (None, 'Fairfield County, Ohio'))
        self.assertEqual(f('Ireland'), (None, None, 'Ireland'))
        self.assertEqual(f('Hepzibah Stroud place, nowhere'), (None, None, None))
        self.assertEqual(f('Merrowby, Southshire, Ireland')[0], 'Merrowby, Southshire, Ireland')
        self.assertEqual(f('Merrowby, Oldshire, Ireland')[0], 'Merrowby, Southshire, Ireland')   # a region that was renamed
        self.assertEqual(f('Merrowby, Someshire, Ireland'), (None, None, 'Ireland'))             # we don't know which one, so we don't pick

    def test_dates(self):
        for text, want in (('D.+18810403..+00000000..', (1881, 1881)), ('DB+18810000..+00000000..', (None, 1881)), ('DA+18810000..+00000000..', (1881, None)),
                           ('DR+18810000..+18850000..', (1881, 1885)), ('D.+18810000.A+00000000..', (1876, 1886)), ('T about 1881', (1876, 1886)), ('.', None)):
            s = rm_date(text)
            self.assertEqual((s.lo, s.hi) if s else None, want, text)
        self.assertEqual(words_date('BET 1880 AND 1885'), Span(1880, 1885))
        self.assertEqual(words_date('4 MAR 1881'), Span(1881, 1881))
        self.assertEqual(source_kind('Public Member Trees'), 'other people\'s trees')

    def test_rule_on_the_sixteen_trees(self):
        x = lambda n: [(1, 0, 1)] * n
        cases = [  # named and died, places as (people, street or farm known, maps good), right answers
            (50, [(30, 12, 1), (4, 1, 0), (3, 0, 0)] + [(2, 0, 0)] * 4, 'one town'), (45, [(20, 10, 1), (14, 7, 1)] + [(2, 0, 0)] * 3, 'several towns'),
            (40, [(26, 3, 1)] + x(4), 'fanlight'), (40, [(3, 1, 1), (2, 0, 0), (2, 0, 0)] + x(7), 'fanlight'), (50, [(6, 3, 1), (5, 2, 1), (5, 2, 0), (5, 1, 0)] + x(19), 'fanlight'),
            (50, [(15, 0, 0), (14, 8, 1), (9, 0, 0)], 'several towns'), (44, [(n, 1, 1) for n in (5, 5, 4, 4, 4, 4, 4, 4, 4)], 'fanlight'),
            (46, [(18, 8, 1), (16, 6, 1)] + x(6), 'several towns'), (10, [(8, 0, 0), (2, 1, 1)], 'fanlight'), (22, [(20, 0, 0)], 'fanlight'),
            (45, [(25, 9, 1)] + [(2, 0, 0)] * 5 + x(1), 'one town'), (40, [(28, 9, 1)] + [(2, 0, 0)] * 4, 'one town'), (44, [(12, 5, 1), (10, 4, 1), (9, 2, 1)] + x(5), 'several towns'),
            (52, [(9, 6, 1)] + [(5, 0, 0)] * 7, 'fanlight'), (46, [(14, 4, 1)] + [(3, 1, 1)] * 4 + [(2, 0, 0)] * 7, 'several towns'), (40, [(24, 10, 1)] + [(2, 0, 0)] * 4, 'one town')]
        for named, places, want in cases:
            table = {f'p{i:02}': p[:2] for i, p in enumerate(places)}
            got = checks.verdict(named, table, {f'p{i:02}': bool(p[2]) for i, p in enumerate(places)})['answer']
            self.assertEqual(got.split(',')[0], want)

    def test_nothing_private_is_printed(self):
        for path in (self.rm, self.ged):
            out = io.StringIO()
            old, home.from_this_mac = home.from_this_mac, lambda t: [next(iter(t.people))]
            with contextlib.redirect_stdout(out):
                report.run(path, self.gaz, 2026)
            home.from_this_mac = old
            text = out.getvalue().lower()
            self.assertIn('lancaster, fairfield county, ohio', text)
            for word in NAMES | {'mulberry', 'broad st', 'apr', '.jpg'}:
                self.assertNotIn(word, text)

    def test_guard(self):
        with self.assertRaises(TypeError):
            guard.say('{}', 'Merrow')
        r = subprocess.run([sys.executable, '-c', 'import guard; guard.quiet_errors(); raise ValueError("Merrow")'], cwd=HERE, capture_output=True, text=True)
        self.assertNotIn('Merrow', r.stdout + r.stderr)

    def test_files_are_never_written(self):
        path = os.path.join(self.rm, 'tree.rmtree')
        from readers import open_rm
        with self.assertRaises(sqlite3.OperationalError):
            open_rm(path).execute('DELETE FROM PersonTable')


if __name__ == '__main__':
    unittest.main()
