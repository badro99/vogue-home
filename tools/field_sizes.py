"""Smaller copies of the field pictures, for the pieces the field draws small.

The field draws a piece at (its share of the square) x (the square) x (the screen's pixel ratio): a 9 cm cup on a
phone needs ~190 px, a 27 cm plate ~500 px. app.js picks the smallest copy that is big enough, so the first screen
costs a fraction of the full pictures. The product page, the table and the search still use the full picture.

For every piece in img/f/index.json this writes img/f/<size>/<name>.webp for each size below that is smaller than
the picture, and lists the sizes it has in the entry's "v". Run it again after a batch adds pieces: it only makes
what is missing (or older than its source). A piece without "v" simply loads its full picture, so nothing breaks
if this is forgotten; the field is only slower.

    python3 tools/field_sizes.py            (from the site's root; needs Pillow)
"""
import json, os, sys
from PIL import Image

SIZES = [200, 300, 420]          # longest side, px; the full pictures are ~600
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDX = os.path.join(ROOT, 'img', 'f', 'index.json')


def main():
    raw = open(IDX, encoding='utf-8').read()
    d = json.loads(raw)
    made = 0
    for slug, e in d.items():
        src = os.path.join(ROOT, e['src'])
        if not e['src'].startswith('img/f/') or not os.path.exists(src):
            e.pop('v', None); continue
        im = None; have = []
        for L in SIZES:
            if L >= max(e['w'], e['h']) * .9: break          # no copy within 10 % of the full picture
            out = os.path.join(ROOT, 'img', 'f', str(L), os.path.basename(e['src']))
            if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src):
                if im is None:
                    im = Image.open(src); im.load()
                    if im.mode not in ('RGBA', 'RGB'): im = im.convert('RGBA')
                k = L / max(im.size)
                sm = im.resize((max(1, round(im.size[0] * k)), max(1, round(im.size[1] * k))), Image.LANCZOS)
                os.makedirs(os.path.dirname(out), exist_ok=True)
                sm.save(out, 'WEBP', quality=82, alpha_quality=90, method=6)
                made += 1
            have.append(L)
        if have: e['v'] = have
        else: e.pop('v', None)
    new = json.dumps(d, ensure_ascii=False)
    if new != raw:
        open(IDX, 'w', encoding='utf-8').write(new)
    print(f'{made} pictures made, {sum(1 for e in d.values() if e.get("v"))}/{len(d)} pieces have smaller copies')


if __name__ == '__main__':
    sys.exit(main())
