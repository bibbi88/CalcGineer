# Makes src/graphfont.json: a subset of DejaVu Sans Condensed (regular + bold) for graph PDF export
import base64, json, io, sys
from fontTools import subset
from fontTools.ttLib import TTFont
RANGES = [(0x20,0x7e),(0xa0,0x17f),(0x370,0x3ff),(0x2010,0x2044),(0x2070,0x209f),(0x2100,0x214f),(0x2190,0x21ff),(0x2200,0x22ff),(0x2a2f,0x2a2f),(0x25a0,0x25ff)]
out = {}
for key, fn in [('normal','DejaVuSansCondensed.ttf'),('bold','DejaVuSansCondensed-Bold.ttf')]:
    f = TTFont('/usr/share/fonts/truetype/dejavu/' + fn)
    o = subset.Options(); o.layout_features = ['kern']; o.hinting = False; o.name_IDs = ['*']; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(unicodes=[u for a,b in RANGES for u in range(a,b+1)]); s.subset(f)
    b = io.BytesIO(); f.save(b); out[key] = base64.b64encode(b.getvalue()).decode()
    print(key, len(b.getvalue()))
json.dump(out, open('src/graphfont.json','w'))
