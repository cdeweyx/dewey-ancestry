"""One shape for a tree, whichever file it came from."""
import re
from dataclasses import dataclass, field


@dataclass
class Span:
    """Years a date could mean. None is an open end."""
    lo: int | None = None
    hi: int | None = None

    @property
    def year(self):
        if self.lo is None or self.hi is None:
            return self.lo if self.hi is None else self.hi
        return (self.lo + self.hi) // 2


@dataclass
class Cite:
    source: object
    title: str
    page: str = ''


@dataclass
class Event:
    kind: str
    span: Span | None = None
    place: str = ''
    site: str = ''
    text: str = ''
    cites: list = field(default_factory=list)


@dataclass
class Media:
    path: str = ''
    title: str = ''
    kind: str = 'image'
    on: set = field(default_factory=set)      # what it's attached to: person, family, fact, source, citation...
    people: set = field(default_factory=set)  # attached straight to these people
    profile: set = field(default_factory=set)  # the main picture for these people


@dataclass
class Link:
    child: object
    parent: object
    role: str          # father or mother
    birth: bool        # marked as a birth link (or not marked at all)
    family: object
    preferred: bool = False


@dataclass
class Person:
    id: object
    sex: str = '?'
    given: str = ''
    surname: str = ''
    marked_living: bool | None = None
    events: list = field(default_factory=list)
    cites: list = field(default_factory=list)
    file_birth: int = 0   # the birth year the program worked out itself

    @property
    def named(self):
        blank = r'(unknown|unk|\?+|_+|-+|n\.?n\.?|private|living|mr\.?|mrs\.?|miss)?'
        return not (re.fullmatch(blank, self.given.strip().lower()) and re.fullmatch(blank, self.surname.strip().lower()))

    def first(self, *kinds):
        return next((e.span for k in kinds for e in self.events if e.kind == k and e.span), None)

    @property
    def born(self):
        s = self.first('birth')
        if s:
            return s
        s = self.first('baptism')
        return Span(None, s.hi) if s else None

    @property
    def died(self):
        s = self.first('death')
        if s:
            return s
        s = self.first('burial', 'cremation')
        return Span(None, s.hi) if s else None

    def all_cites(self):
        return self.cites + [c for e in self.events for c in e.cites]


@dataclass
class Tree:
    people: dict = field(default_factory=dict)
    links: list = field(default_factory=list)
    families: int = 0
    couples: list = field(default_factory=list)
    media: list = field(default_factory=list)
    sources: dict = field(default_factory=dict)  # id -> title
    citations: int = 0
    notes: dict = field(default_factory=dict)
    places: int = 0
    home: object = None
    checks: dict = field(default_factory=dict)  # signs we read the file correctly


KINDS = {
    'birth': 'birth', 'christen': 'baptism', 'christening': 'baptism', 'baptism': 'baptism', 'death': 'death',
    'burial': 'burial', 'cremation': 'cremation', 'census': 'census', 'census (family)': 'census',
    'residence': 'residence', 'residence (family)': 'residence', 'marriage': 'marriage', 'probate': 'probate',
    'will': 'probate', 'military': 'military', 'draft registration': 'military', 'immigration': 'journey',
    'emigration': 'journey', 'arrival': 'journey', 'departure': 'journey', 'naturalization': 'journey',
    'occupation': 'work', 'education': 'school', 'divorce': 'divorce', 'obituary': 'obituary',
    'birt': 'birth', 'chr': 'baptism', 'bapm': 'baptism', 'deat': 'death', 'buri': 'burial', 'crem': 'cremation',
    'cens': 'census', 'resi': 'residence', 'marr': 'marriage', 'prob': 'probate', '_milt': 'military',
    'immi': 'journey', 'emig': 'journey', 'natu': 'journey', 'occu': 'work', 'educ': 'school', 'div': 'divorce',
}


def kind_of(name):
    return KINDS.get((name or '').strip().lower(), 'other')


def rm_date(text):
    """RootsMagic's coded date: D, a direction, then +yyyymmdd, a qualifier, and a second date."""
    text = text or ''
    m = re.match(r'^[DQR](.)([+-])(\d{4})\d{4}(.)(.)(?:([+-])(\d{4})\d{4}(.)(.))?', text)
    if not m:
        return words_date(text[1:] if text.startswith('T') else text)
    a, b = int(m[3]), int(m[7] or 0)
    a, b = a if a > 99 else 0, b if b > 99 else 0      # a year like 0005 is a typing slip
    if m[2] == '-' or not (a or b):
        return None
    way, loose = m[1], m[5] not in '.'
    if way in 'BYTU':
        return Span(None, a)
    if way in 'AFI':
        return Span(a, None)
    if a and b:
        return Span(min(a, b), max(a, b))
    a = a or b
    return Span(a - 5, a + 5) if loose else Span(a, a)


def words_date(text):
    """GEDCOM and typed dates."""
    t = (text or '').upper()
    t = re.sub(r'@#D[A-Z ]+@', '', t)
    if re.search(r'\bB\.?C\b', t):
        return None
    years = [int(y) for y in re.findall(r'(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)', t)]
    if not years:
        return None
    if re.search(r'\b(BEF|BEFORE|BY|TO|UNTIL)\b', t) and len(years) == 1:
        return Span(None, years[0])
    if re.search(r'\b(AFT|AFTER|FROM|SINCE)\b', t) and len(years) == 1:
        return Span(years[0], None)
    if len(years) > 1:
        return Span(min(years), max(years))
    loose = re.search(r'\b(ABT|ABOUT|CAL|EST|CIRCA|CA|C|SAY|INT)\b|\?', t)
    return Span(years[0] - 5, years[0] + 5) if loose else Span(years[0], years[0])


# What a source is, from its title. Order matters: the first match wins.
SOURCES = [
    ('other people\'s trees', r'family trees?\b|member trees?|oneworldtree|one world tree|millennium file|geneanet|wikitree|ancestral file|pedigree resource|family data collection|family group sheet'),
    ('census', r'census|population schedule'),
    ('find a grave', r'find ?a ?grave|billiongraves|cemetery|headstone|gravestone|burial'),
    ('obituary or newspaper', r'obituar|newspaper|gazette|press\b'),
    ('social security', r'social security|numident'),
    ('will or probate', r'\bwills?\b|probate|estate'),
    ('military', r'draft|military|army|navy|marine|soldier|pension|veteran|enlist|muster|world war|civil war|regiment|revolution'),
    ('marriage', r'marriage|wedding|bann|divorce'),
    ('birth or baptism', r'birth|baptis|christen'),
    ('death', r'death|mortality|funeral'),
    ('church', r'church|parish|catholic|lutheran|methodist|presbyter|quaker|dutch reformed|diocese|synagogue'),
    ('immigration', r'passenger|immigra|emigra|naturali|border crossing|passport|arrival|crew list|citizenship'),
    ('city directory', r'director(y|ies)|phone|public records index|voter'),
    ('school', r'yearbook|school|college|university|alumni'),
    ('land', r'land|deed|homestead|tax list|tax record'),
]


def source_kind(title):
    t = (title or '').lower()
    return next((k for k, rx in SOURCES if re.search(rx, t)), 'other')


# Kinds of record that often name a person's parents, or put a child in the parents' house.
NAMES_PARENTS = {'census', 'birth or baptism', 'death', 'church', 'marriage', 'will or probate', 'obituary or newspaper',
                 'social security'}
