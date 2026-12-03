"""The Baobab wall without its wall: the three arches cut out of the showroom photograph, for the dark Baobab page.

Keeps each arch (its white frame, the marble, the shelves that stick out past the frame) and drops the cream wall and
the floor, so the page's brown shows between the arches; baobab.css gives them their LED glow back. The picture is
also cropped to the arches, so they draw bigger. Writes img/baobab/arches.webp and img/baobab/arches.json (the
geometry of wall.json, re-expressed in fractions of the cropped picture).

    python3 tools/baobab_arches.py        (from the site's root; needs Pillow)
"""
import json, os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = json.load(open(os.path.join(ROOT, 'img', 'baobab', 'wall.json')))
im = Image.open(os.path.join(ROOT, G['src'])).convert('RGB')
W, H = im.size
px = lambda x, y: sum(im.getpixel((int(x), int(y)))) / 3


def edge(xs, y):   # first x along xs where the bright wall gives way to the frame (a clear drop in brightness)
    prev = None
    for x in xs:
        v = px(x, y)
        if prev is not None and prev - v > 18: return x
        prev = v
    raise SystemExit(f'no edge at y={y}')


S = 2   # drawn at twice the size, then reduced: soft, clean edges
mask = Image.new('L', (W * S, H * S), 0)
d = ImageDraw.Draw(mask)
thick = G['thick'] * H
bottom = None
boxes = []
for a in G['arches']:
    x0, x1 = a['x0'] * W, a['x1'] * W
    L = edge(range(int(x0) + 4, int(x0) + 40), 1300)            # wall → frame, coming from the left
    R = edge(range(int(x1) - 4, int(x1) - 40, -1), 1300) + 1    # and from the right
    cx = (L + R) / 2
    top = edge(range(int(a['top'] * H) - 60, int(a['top'] * H)), cx) if False else None
    ys = range(60, int(a['shelves'][0] * H))
    prev = None
    for y in ys:                                                  # the arch's crown, scanning down its middle
        v = px(cx, y)
        if prev is not None and prev - v > 12: top = y; break
        prev = v
    if bottom is None:                                            # the frame meets the floor
        prev = None
        for y in range(int(a['shelves'][-1] * H) + 100, H - 2):
            v = px(cx, y)
            if prev is not None and prev - v > 20: bottom = y; break
            prev = v
    r = (R - L) / 2
    cy = top + r
    d.ellipse([L * S, top * S, R * S, (top + 2 * r) * S], fill=255)
    d.rectangle([L * S, cy * S, R * S, bottom * S], fill=255)
    for y in a['shelves']:                                        # the shelves run past the frame
        d.rectangle([x0 * S, y * H * S, x1 * S, (y * H + thick) * S], fill=255)
    boxes.append((L, R, top))
    print(f'arch L={L} R={R} top={top} r={r:.0f}')
print('bottom', bottom)
mask = mask.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.6))

pad = 70                                                          # room for the glow the page draws around them
cx0 = int(min(a['x0'] for a in G['arches']) * W) - pad
cx1 = int(max(a['x1'] for a in G['arches']) * W) + pad
cy0 = min(b[2] for b in boxes) - pad
cy1 = bottom + 30
out = im.copy(); out.putalpha(mask)
out = out.crop((cx0, cy0, cx1, cy1))
cw, ch = out.size
out.save(os.path.join(ROOT, 'img', 'baobab', 'arches.webp'), 'WEBP', quality=86, alpha_quality=95, method=6)

fx = lambda v: round((v * W - cx0) / cw, 4)
fy = lambda v: round((v * H - cy0) / ch, 4)
N = {'src': 'img/baobab/arches.webp', 'w': cw, 'h': ch, 'thick': round(G['thick'] * H / ch, 4),
     'arches': [{'x0': fx(a['x0']), 'x1': fx(a['x1']), 'inset': round(a['inset'] * W / cw, 4), 'top': fy(a['top']),
                 'shelves': [fy(y) for y in a['shelves']]} for a in G['arches']],
     'sign': [fx(G['sign'][0]), fy(G['sign'][1])], 'scale': round(cw / W, 4)}
json.dump(N, open(os.path.join(ROOT, 'img', 'baobab', 'arches.json'), 'w'))
print(cw, ch, json.dumps(N)[:200])
