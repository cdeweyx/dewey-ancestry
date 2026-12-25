"""Makes app/public/fonts/bodoni-head.woff2 and besley.woff2 from the open-licensed originals.
Bodoni Moda and Besley, from github.com/google/fonts (ofl/bodonimoda, ofl/besley).
  pip install fonttools brotli
  python3 tools/type/fonts.py BodoniModa[opsz,wght].ttf Besley[wght].ttf"""
import sys
OUT='app/public/fonts/'
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont as inst
from fontTools.subset import Subsetter, Options
import os
chars=sorted(TTFont(OUT+'bodoni.woff2').getBestCmap())
def sub(f):
  o=Options(); o.flavor='woff2'; o.layout_features=['kern','liga','mark','mkmk','ccmp','locl','lnum','tnum','onum','pnum']; o.name_IDs=[0,1,2,3,4,5,6,13,14]; o.hinting=False
  s=Subsetter(o); s.populate(unicodes=chars+[0x2009,0x2011]); s.subset(f); f.flavor='woff2'; return f
b=TTFont(sys.argv[1])
b=inst(b,{'wght':540,'opsz':(6,6,11)})
g=b['glyf']; cm=b.getBestCmap()
for u in (0x2d,0x2010,0x2011):
  if u in cm:
    n=cm[u]; gl=g[n]
    if gl.isComposite(): continue
    ys=[y for _,y in gl.coordinates]; lo,hi=min(ys),max(ys); mid=(lo+hi)/2; t=92
    gl.coordinates=type(gl.coordinates)([(x,round(mid-t/2) if y<mid else round(mid+t/2)) for x,y in gl.coordinates]); gl.recalcBounds(g)
    if n in b['gvar'].variations: b['gvar'].variations[n]=[]
for n in b.getGlyphOrder():
  if n not in b['gvar'].variations: b['gvar'].variations[n]=[]
# The font ships with no pairs for W, so Walter and Welch open up. Add them.
from fontTools.otlLib import builder as B
from fontTools.ttLib.tables import otTables as ot
gm=b.getReverseGlyphMap(); pairs={}
for chs,v in (('aàáâãäåæeèéêëoòóôõöøœcdgq',-150),('ruyn',-110),('sm',-110),('i',-20),('.,',-190)):
  for ch in chs:
    if ord(ch) in cm: pairs[('W',cm[ord(ch)])]=(B.buildValue({'XAdvance':v}),None)
lk=ot.Lookup(); lk.LookupType=2; lk.LookupFlag=0; lk.SubTable=B.buildPairPosGlyphs(pairs,gm); lk.SubTableCount=len(lk.SubTable)
G=b['GPOS'].table; G.LookupList.Lookup.append(lk); G.LookupList.LookupCount=len(G.LookupList.Lookup); ix=G.LookupList.LookupCount-1
for fr in G.FeatureList.FeatureRecord:
  if fr.FeatureTag=='kern': fr.Feature.LookupListIndex.append(ix); fr.Feature.LookupCount=len(fr.Feature.LookupListIndex)
sub(b).save(OUT+'bodoni-head.woff2')
k=TTFont(sys.argv[2])
k=inst(k,{'wght':(400,400,600)})
for n in k.getGlyphOrder():
  if n not in k['gvar'].variations: k['gvar'].variations[n]=[]
sub(k).save(OUT+'besley.woff2')
for f in ('bodoni-head','besley'):
  t=TTFont(OUT+f+'.woff2'); print(f,os.path.getsize(OUT+f+'.woff2'),len(t.getBestCmap()),[ (n.nameID,str(n)[:110]) for n in t['name'].names if n.nameID in(0,13)][:2])
