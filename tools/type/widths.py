"""Writes app/src/views/tree/widths.ts: how wide each letter is, so a layout comes out the same in a test as it does on a screen.
  pip install fonttools brotli
  python3 tools/type/widths.py"""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont as inst
out=['// Made by tools/type/widths.py. How far each letter moves the pen, in thousandths of the text size.']
for name,f,w in (('NAME','goudy',400),('PLAIN','hanken',450)):
  t=TTFont(f'app/public/fonts/{f}.woff2'); t=inst(t,{'wght':w}) if 'fvar' in t else t; u=t['head'].unitsPerEm; h=t['hmtx']; cm=t.getBestCmap()
  by={}
  for c,g in sorted(cm.items()): by.setdefault(round(h[g][0]*1000/u),[]).append(c)
  esc=lambda c: chr(c) if 32<c<0x2000 and c not in(0x22,0x27,0x5c,0x60,0xa0,0xad) and not 0x300<=c<0x370 else f'\\u{c:04x}'
  out.append(f'export const {name}: Record<number, string> = {{')
  out+=[f"  {k}: '{''.join(map(esc,v))}'," for k,v in sorted(by.items())]
  out.append('}')
open('app/src/views/tree/widths.ts','w').write('\n'.join(out)+'\n')
