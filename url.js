/* Vogue Home · les adresses
   Every view has a real address under the site's root, so Google can index a piece and a shared link shows its picture:
     (the field)  ·  boutique/  ·  c/<collection>/  ·  f/<collection>/  ·  p/<piece>/  ·  maison/
     table/  ·  table/<id>/  ·  cadeau/  ·  baobab/  ·  baobab/<piece>/  ·  recherche/<words>
   The root is never written here: it is read from the page's <base href> (pinned at the top of every page), so the site
   works as badro99.github.io/vogue-home/ today and on its own domain tomorrow. tools/build-pages.py writes a page for
   every address that should be found; GitHub Pages answers every other one with 404.html, which boots the same app.
   Old #/… links, already shared, become their address before anything reads it.
   Loaded first, before baobab.js, extras.js, search.js and app.js: window.VHurl. */
(() => {
'use strict';
const BASE = new URL('.', document.baseURI).pathname;   // '/vogue-home/' live, '/vh-url/' on a local test
const ROOTS = new Set(['boutique', 'c', 'f', 'p', 'maison', 'table', 'cadeau', 'baobab', 'recherche']);
const trim = p => p.replace(/(^|\/)index\.html$/, '$1').replace(/\/+$/, '');

/* the address of a view: href('p', slug) → '/vogue-home/p/<slug>/'; href() → the field; recherche keeps its words bare */
function href(...seg) {
  seg = seg.filter(s => s != null && s !== '');
  if (!seg.length) return BASE;
  return BASE + seg.map(s => encodeURIComponent(s)).join('/') + (seg[0] === 'recherche' && seg.length > 1 ? '' : '/');
}
/* the view an address names, as its parts: ['p', slug], ['recherche', 'verre bleu'], [] for the field */
function parts(u = location) {
  const path = u.pathname || '';
  if (!path.startsWith(BASE)) return [];
  const rest = trim(path.slice(BASE.length));
  if (!rest) return [];
  return rest.split('/').map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });
}
/* is the page already at that address? */
const is = h => trim(new URL(h, location.href).pathname) === trim(location.pathname);
/* go somewhere the way a link does: a new step in history, then every module hears it as it hears Back */
function go(h) {
  if (!is(h)) history.pushState(null, '', h);
  dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
}

/* an old #/… link: its address replaces it before anything reads the page's location */
if (location.hash.startsWith('#/')) {
  const h = location.hash.slice(2).replace(/^\/+/, '');
  const tail = !h || h.endsWith('/') || /^recherche\/./.test(h) ? '' : '/';
  try { history.replaceState(history.state, '', BASE + h + tail); } catch (e) { }
}

/* every link inside the site stays in the app: no page reload, one step in history, the same path as Back and Forward.
   Listened on window, so the handlers that already open a piece, a collection or an overlay (and cancel the click) go first. */
addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href]');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const seg = parts(u);
  if (seg.length && !ROOTS.has(seg[0])) return;   // a file of the site (a picture, a PDF) opens as itself
  e.preventDefault();
  if (is(u.pathname)) return;                     // a link to the view already shown does nothing, as a #/ link did
  go(u.pathname);
});

/* the tab's title follows the address, with the same words tools/build-pages.py writes in each page's <title> */
const SITE = 'Vogue Home';
const FIXED = { '': 'Vogue Home · L’art de recevoir · Tanger', boutique: 'Les collections', table: 'Dresser la table', cadeau: 'Idées cadeaux',
  maison: 'La maison · Showroom à Tanger', baobab: 'Baobab Collection · Bougies et diffuseurs', recherche: 'Recherche' };
function title() {
  const [r = '', id] = parts(), VH = window.VH || {};
  let t = FIXED[r];
  if (r === 'p' && id) t = (VH.products || []).find(p => p.slug === id)?.name || t;
  if ((r === 'c' || r === 'f') && id) t = (VH.collections || []).find(c => c.id === id)?.name || t;
  if (r === 'baobab' && id) t = (VH.products || []).find(p => p.slug === id)?.name || t;
  const next = !r ? FIXED[''] : t ? `${t} · ${SITE}` : SITE;
  if (document.title !== next) document.title = next;
}
let titleQ = 0;
const queueTitle = () => { if (!titleQ) titleQ = setTimeout(() => { titleQ = 0; title(); }, 0); };
for (const k of ['pushState', 'replaceState']) {
  const f = history[k];
  history[k] = function (...a) { const r = f.apply(this, a); queueTitle(); return r; };
}
addEventListener('popstate', queueTitle);

window.VHurl = { base: BASE, href, parts, is, go };
})();
