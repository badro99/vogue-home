#!/usr/bin/env python3
"""Vogue Home · build-pages

Writes a real page for every address of the site that should be found, so Google can index each piece and a link shared
on WhatsApp, Instagram or Facebook shows the piece's name, picture and words. Every page is index.html with its own head
(title, description, canonical, Open Graph, JSON-LD) and a <noscript> text for crawlers; the app boots straight into the
view the address names (url.js), exactly as when it is reached by clicking around.

  p/<slug>/index.html          every piece that is not hidden (Baobab included)
  c/<collection>/index.html    every collection (Baobab has its own page, baobab/)
  boutique/ baobab/ table/ cadeau/ maison/
  404.html                     GitHub Pages answers every other address with it (recherche/…, f/…, table/<id>/, baobab/<slug>/)
  sitemap.xml, robots.txt
  img/og/p/<slug>.jpg          the share picture: the piece on paper, SHARE × SHARE px, JPEG (WhatsApp is surer with it than webp)

Run it from the repo root after any change to data.js (a piece added, renamed, re-priced or hidden) or to index.html,
then commit what it wrote:

    python3 tools/build-pages.py              # only redraws share pictures whose photo is newer
    python3 tools/build-pages.py --force      # redraws every share picture
    SITE=https://www.example.ma/ python3 tools/build-pages.py    # once the site has its own domain

Needs Python 3.8+ and Pillow (pip3 install Pillow). Pages are only rewritten when their content changes.
"""
import hashlib
import html
import json
import os
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

SITE = os.environ.get('SITE', 'https://badro99.github.io/vogue-home/')   # the live root, absolute, with its trailing slash
if not SITE.endswith('/'):
    SITE += '/'
ROOT = Path(__file__).resolve().parent.parent
PAPER = (0xF4, 0xF0, 0xE8)   # --paper
SHARE = 1000   # a piece's share picture, square: sharp in every preview, ~50 KB (1200 weighs half as much again for no visible gain)
FORCE = '--force' in sys.argv
NAME = 'Vogue Home'
TEL = '+212661507462'

# ───────── the catalogue ─────────
src = (ROOT / 'data.js').read_text(encoding='utf-8').strip()
VH = json.loads(src[src.index('=') + 1:].rstrip(';'))
P = {p['slug']: p for p in VH['products']}
SHOWN = [p for p in VH['products'] if not p.get('hide')]
C = {c['id']: c for c in VH['collections']}
COLS = [c for c in VH['collections'] if c['id'] != 'baobab']   # Baobab has its own page, the wall
for p in SHOWN:
    assert re.fullmatch(r'[a-z0-9-]+', p['slug']), 'a slug must be a plain address: ' + p['slug']

TPL = (ROOT / 'index.html').read_text(encoding='utf-8')
SEO = re.compile(r'<!-- seo:[^>]*-->\n.*?<!-- /seo -->\n', re.S)
assert SEO.search(TPL) and '<base href="./">' in TPL and '<!-- page -->' in TPL, 'index.html lost its markers (seo, base, page)'
STORE = re.search(r'<script type="application/ld\+json">(.*?)</script>', SEO.search(TPL).group(0), re.S).group(1)

esc = lambda s: html.escape(str(s), quote=True)
url = lambda path='': SITE + path


def summary(text, n=158):
    t = re.sub(r'\s+', ' ', text).strip()
    if len(t) <= n:
        return t
    t = t[:n - 1].rsplit(' ', 1)[0].rstrip(' ,;:·.')
    return t + '…'


def money(n):
    return 'Prix sur demande' if n is None else f'{n:,}'.replace(',', ' ') + ' MAD'


def ld(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace('</', '<\\/') + '</script>'


def write(path, text):   # only when it changed: a rebuild leaves untouched pages untouched
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.read_text(encoding='utf-8') == text:
        return False
    path.write_text(text, encoding='utf-8')
    return True


# ───────── share pictures ─────────
def stamp(path):
    return hashlib.md5(path.read_bytes()).hexdigest()[:8]


def cutout(src):   # a piece's photo, cropped to the piece
    im = Image.open(ROOT / src).convert('RGBA')
    box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    return im.crop(box) if box else im


def picture(pieces, dst, size, fill=.8):
    """the pieces on paper, side by side and standing on one line, each at its real size against the tallest (cm);
    together they take `fill` of the frame. Redrawn only when a photo is newer than the picture (or with --force)."""
    d, srcs = ROOT / dst, [ROOT / p['img']['src'] for p in pieces]
    if FORCE or not d.exists() or any(d.stat().st_mtime < s.stat().st_mtime for s in srcs):
        W, H = size
        ims, tall = [cutout(p['img']['src']) for p in pieces], max(p['cm'] for p in pieces)
        hs = [H * (p['cm'] / tall if len(pieces) > 1 else 1) for p in pieces]            # heights before fitting
        ws = [h * im.width / im.height for h, im in zip(hs, ims)]
        gap = W * .04 if len(pieces) > 1 else 0
        k = min(W * fill / (sum(ws) + gap * (len(ims) - 1)), H * fill / max(hs))
        out, x = Image.new('RGB', size, PAPER), (W - k * (sum(ws) + gap * (len(ims) - 1))) / 2
        floor = (H + k * max(hs)) / 2
        for im, w, h in zip(ims, ws, hs):
            im = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
            out.paste(im, (round(x), round(floor - im.height)), im)
            x += im.width + gap * k
        d.parent.mkdir(parents=True, exist_ok=True)
        out.save(d, 'JPEG', quality=74, optimize=True, progressive=True)
    return {'src': f'{dst}?v={stamp(d)}', 'w': size[0], 'h': size[1]}


DEFAULT_PIC = {'src': 'img/og.jpg?v=3', 'w': 1200, 'h': 630}


# ───────── a page ─────────
def head(title, desc, path, pic, alt, og_type='website', extra=(), data=(), robots=None, canonical=True):
    lines = [f'<title>{esc(title)}</title>',
             f'<meta name="description" content="{esc(desc)}">',
             '<meta name="theme-color" content="#F4F0E8">']
    if robots:
        lines.append(f'<meta name="robots" content="{robots}">')
    if canonical:
        lines.append(f'<link rel="canonical" href="{esc(url(path))}">')
    lines += [f'<meta property="og:type" content="{og_type}">',
              f'<meta property="og:site_name" content="{NAME}">',
              '<meta property="og:locale" content="fr_MA">',
              f'<meta property="og:title" content="{esc(title)}">',
              f'<meta property="og:description" content="{esc(desc)}">']
    if canonical:
        lines.append(f'<meta property="og:url" content="{esc(url(path))}">')
    lines += [f'<meta property="og:image" content="{esc(url(pic["src"]))}">',
              '<meta property="og:image:type" content="image/jpeg">',
              f'<meta property="og:image:width" content="{pic["w"]}">',
              f'<meta property="og:image:height" content="{pic["h"]}">',
              f'<meta property="og:image:alt" content="{esc(alt)}">',
              *extra,
              '<meta name="twitter:card" content="summary_large_image">',
              *[ld(d) for d in data]]
    return '<!-- seo: written by tools/build-pages.py from data.js -->\n' + '\n'.join(lines) + '\n<!-- /seo -->\n'


STYLE = ('<style>.ns{position:fixed;inset:0;z-index:999;overflow:auto;background:#F4F0E8;color:#1C1A16;padding:32px 20px;'
         'font:15px/1.55 Geist,system-ui,sans-serif}.ns main{max-width:640px;margin:0 auto}.ns a{color:#0C3C34}'
         '.ns h1{font:400 32px/1.15 Marcellus,serif;margin:16px 0 8px}.ns img{display:block;max-width:100%;height:auto;margin:16px 0}'
         '.ns ul{padding-left:18px}</style>')
FOOT = ('<p>Showroom Vogue Home, avenue Youssef Ibn Tachfine, Résidence Chahbae C, Tanger · '
        f'<a href="tel:{TEL}">06 61 50 74 62</a> · livraison partout au Maroc, paiement à la livraison.</p>')


def noscript(crumbs, h1, body):
    nav = ' · '.join(f'<a href="{esc(h)}">{esc(t)}</a>' for t, h in [(NAME, './'), *crumbs])
    return (f'<noscript>{STYLE}<div class="ns"><main><p>{nav}</p><h1>{esc(h1)}</h1>{body}{FOOT}</main></div></noscript>\n')


def page(path, seo, ns, base=None, depth_attr=None):
    depth = path.count('/') if base is None else 0
    b = base if base is not None else '../' * depth or './'
    tag = f'<base href="{b}"' + (f' data-depth="{depth_attr}"' if depth_attr is not None else '') + '>'
    out = TPL.replace('<base href="./">', tag, 1)
    out = SEO.sub(lambda m: seo, out, count=1)
    return out.replace('<!-- page -->\n', '<!-- page -->\n' + ns, 1)


def links(ps):
    return '<ul>' + ''.join(f'<li><a href="p/{p["slug"]}/">{esc(p["name"])}</a> · {esc(money(p.get("price")))}</li>' for p in ps) + '</ul>'


def item_list(ps):
    return {'@type': 'ItemList', 'numberOfItems': len(ps),
            'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': url(f'p/{p["slug"]}/'), 'name': p['name']} for i, p in enumerate(ps)]}


def lead_order(c):   # as the app shows a collection: its chosen pieces first, then the rest in catalogue order
    ps = [p for p in SHOWN if p['col'] == c['id']]
    lead = [P[s] for s in c.get('lead', []) if s in P and P[s] in ps]
    return lead + [p for p in ps if p not in lead]


built = {}   # path → html
pics = {}

# the pieces
for p in SHOWN:
    slug, bb = p['slug'], p['col'] == 'baobab'
    path = f'p/{slug}/'
    pic = pics[slug] = picture([p], f'img/og/p/{slug}.jpg', (SHARE, SHARE))
    col = C[p['col']]
    col_name, col_path = ('Baobab Collection', 'baobab/') if bb else (col['name'], f'c/{col["id"]}/')
    sub = p.get('sub', '').strip()
    desc = summary(f'{sub}. {p["desc"]}' if sub and not sub.endswith(('.', '!', '?')) else f'{sub} {p["desc"]}')
    price = p.get('price')
    product = {'@context': 'https://schema.org', '@type': 'Product', 'name': p['name'],
               'image': [url(pic['src']), url(p['img']['src'])], 'description': re.sub(r'\s+', ' ', f'{sub}. {p["desc"]}').strip(),
               'category': col_name, 'url': url(path)}
    if p.get('brand'):
        product['brand'] = {'@type': 'Brand', 'name': p['brand']}
    elif bb:
        product['brand'] = {'@type': 'Brand', 'name': 'Baobab Collection'}
    if p.get('ref'):
        product['sku'] = p['ref']
    extra = []
    if price is not None:
        product['offers'] = {'@type': 'Offer', 'price': str(price), 'priceCurrency': 'MAD', 'availability': 'https://schema.org/InStock',
                             'itemCondition': 'https://schema.org/NewCondition', 'url': url(path),
                             'seller': {'@type': 'Organization', 'name': NAME}}
        extra = [f'<meta property="product:price:amount" content="{price}">', '<meta property="product:price:currency" content="MAD">']
    crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': NAME, 'item': url()},
        {'@type': 'ListItem', 'position': 2, 'name': col_name, 'item': url(col_path)},
        {'@type': 'ListItem', 'position': 3, 'name': p['name'], 'item': url(path)}]}
    rows = ''.join(f'<p>{k} · {esc(v)}</p>' for k, v in [('Taille', p.get('size')), ('Réf.', p.get('ref')), ('Marque', p.get('brand'))] if v)
    ns = noscript([(col_name, col_path)], p['name'],
                  f'<p>{esc(sub)}</p><p><b>{esc(money(price))}</b></p><img src="{esc(p["img"]["src"])}" alt="{esc(p.get("alt") or p["name"])}" '
                  f'width="{p["img"].get("w", "")}" height="{p["img"].get("h", "")}"><p>{esc(p["desc"])}</p>{rows}')
    built[path] = page(path, head(f'{p["name"]} · {NAME}', desc, path, pic, p['name'], 'product', extra, [product, crumbs]), ns)

# the collections
for c in COLS:
    ps = lead_order(c)
    if not ps:
        continue
    path = f'c/{c["id"]}/'
    lead = ps[0]
    desc = summary(f'{c.get("note") or c.get("line", "")} {len(ps)} pièces au showroom de Tanger, livraison partout au Maroc.')
    data = {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': c['name'], 'url': url(path), 'description': desc,
            'isPartOf': {'@type': 'WebSite', 'name': NAME, 'url': url()}, 'mainEntity': item_list(ps)}
    ns = noscript([('Les collections', 'boutique/')], c['name'], f'<p>{esc(c.get("note") or c.get("line", ""))}</p>{links(ps)}')
    built[path] = page(path, head(f'{c["name"]} · {NAME}', desc, path, pics[lead['slug']], c['name'], extra=(), data=[data]), ns)

# boutique, baobab, table, cadeau, maison
grid_line = f'Porcelaine, cristal, laiton et linge brodé, choisis pièce par pièce au showroom de Tanger. {len(COLS)} collections pour composer des tables qui se souviennent.'
built['boutique/'] = page('boutique/', head(f'Les collections · {NAME}', grid_line, 'boutique/', DEFAULT_PIC, NAME, data=[
    {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': 'Les collections', 'url': url('boutique/'), 'description': grid_line,
     'hasPart': [{'@type': 'CollectionPage', 'name': c['name'], 'url': url(f'c/{c["id"]}/')} for c in COLS]}]),
    noscript([], 'Les collections', f'<p>{esc(grid_line)}</p><ul>' + ''.join(f'<li><a href="c/{c["id"]}/">{esc(c["name"])}</a></li>' for c in COLS)
             + '<li><a href="baobab/">Baobab Collection</a></li></ul>'))

bb = [p for p in SHOWN if p['col'] == 'baobab']
bb_line = 'Bougies et diffuseurs Baobab Collection, sur le mur du showroom à Tanger. Distributeur exclusif dans le Nord du Maroc, livraison partout au Maroc.'
bb_pic = picture([P[s] for s in C['baobab'].get('lead', []) if s in P] or bb[:4], 'img/og/baobab.jpg', (1200, 630), fill=.72)   # its lead candles in a row
built['baobab/'] = page('baobab/', head(f'Baobab Collection · Bougies et diffuseurs · {NAME}', bb_line, 'baobab/', bb_pic, 'Bougies Baobab Collection', data=[
    {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': 'Baobab Collection', 'url': url('baobab/'), 'description': bb_line, 'mainEntity': item_list(bb)}]),
    noscript([('Les collections', 'boutique/')], 'Le mur Baobab', f'<p>{esc(bb_line)}</p>{links(bb)}'))

table_line = 'Dressez une vraie table, à l’échelle, avec les assiettes, verres et couverts du showroom de Tanger, puis envoyez-la à Vogue Home sur WhatsApp.'
built['table/'] = page('table/', head(f'Dresser la table · {NAME}', table_line, 'table/', DEFAULT_PIC, NAME),
                       noscript([], 'Dresser la table', f'<p>{esc(table_line)}</p>'))
gift_line = 'L’occasion, le budget : trois pièces choisies au showroom de Tanger, ou un bon d’achat. Emballage cadeau offert, livraison partout au Maroc.'
built['cadeau/'] = page('cadeau/', head(f'Idées cadeaux · {NAME}', gift_line, 'cadeau/', DEFAULT_PIC, NAME),
                        noscript([], 'Idées cadeaux', f'<p>{esc(gift_line)}</p>'))
house_line = 'Le showroom Vogue Home, avenue Youssef Ibn Tachfine à Tanger : porcelaine, cristal, linge brodé, bougies et objets de caractère. Livraison partout au Maroc, paiement à la livraison.'
built['maison/'] = page('maison/', head(f'La maison · Showroom à Tanger · {NAME}', house_line, 'maison/', DEFAULT_PIC, NAME, data=[json.loads(STORE)]),
                        noscript([], 'La maison', f'<p>{esc(house_line)}</p><p>Du lundi au samedi, 10h30 à 20h30 (le vendredi, pause de 12h30 à 13h30). Fermé le dimanche.</p>'))

# ───────── write ─────────
changed = sum(write(ROOT / path / 'index.html', text) for path, text in built.items())

for d in ('p', 'c'):   # a piece or a collection gone from data.js takes its page with it
    for sub in (ROOT / d).iterdir():
        if sub.is_dir() and f'{d}/{sub.name}/' not in built and [x.name for x in sub.iterdir()] == ['index.html']:
            shutil.rmtree(sub)
            changed += 1
for jpg in (ROOT / 'img/og/p').glob('*.jpg'):
    if jpg.stem not in pics:
        jpg.unlink()

# 404.html: GitHub Pages serves it at any address it has no page for. Its root cannot be relative (the depth varies), so the
# site's depth is given instead (data-depth) and the inline script in <head> rebuilds the root from the address shown
site_path = re.sub(r'^https?://[^/]+', '', SITE) or '/'
n404 = page('', SEO.search(TPL).group(0).replace('\n<link rel="canonical"', '\n<meta name="robots" content="noindex">\n<link rel="canonical"')
            .replace(re.search(r'<link rel="canonical"[^>]*>\n', TPL).group(0), '')
            .replace(re.search(r'<meta property="og:url"[^>]*>\n', TPL).group(0), ''),
            '', base=site_path, depth_attr=site_path.strip('/').count('/') + 1 if site_path.strip('/') else 0)
changed += write(ROOT / '404.html', n404)

# sitemap.xml and robots.txt
locs = ['', 'boutique/', 'baobab/', 'maison/', 'table/', 'cadeau/', *[f'c/{c["id"]}/' for c in COLS if f'c/{c["id"]}/' in built],
        *[f'p/{p["slug"]}/' for p in SHOWN]]
def entry(path):
    s = path.split('/')
    img = f'<image:image><image:loc>{esc(url(P[s[1]]["img"]["src"]))}</image:loc></image:image>' if s[0] == 'p' else ''
    return f'<url><loc>{esc(url(path))}</loc>{img}</url>'
changed += write(ROOT / 'sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
                 'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + '\n'.join(entry(p) for p in locs) + '\n</urlset>\n')
changed += write(ROOT / 'robots.txt', f'User-agent: *\nAllow: /\n\nSitemap: {url("sitemap.xml")}\n')

# pieces.json: the list the store's Kiwi dashboard reads (Boutique en ligne › Relier) to link each piece of the site to its
# article in the caisse. Paths stay relative to the site root; the dashboard adds the address it was given.
def piece(p):
    out = {'slug': p['slug'], 'name': p['name'], 'col': p['col'], 'colName': C.get(p['col'], {}).get('name', p['col']),
           'sub': p.get('sub', ''), 'price': p.get('price'), 'img': p['img']['src'].split('?')[0]}
    for k in ('brand', 'ref', 'pack'):
        if p.get(k):
            out[k] = p[k]
    if (ROOT / 'img' / 'f' / f'{p["slug"]}.webp').exists():
        out['thumb'] = f'img/f/{p["slug"]}.webp'
    return out
changed += write(ROOT / 'pieces.json', json.dumps({'site': NAME, 'pieces': [piece(p) for p in SHOWN]}, ensure_ascii=False,
                                                  separators=(',', ':')) + '\n')

print(f'{len(built)} pages ({sum(1 for k in built if k.startswith("p/"))} pieces, {sum(1 for k in built if k.startswith("c/"))} collections), '
      f'{len(locs)} addresses in sitemap.xml, {changed} files written · {SITE}')
