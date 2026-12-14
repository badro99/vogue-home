/* Vogue Home v5 · « L’art de recevoir »
   The interaction model, geometry and timing follow the measurements in docs/research/palmer/components
   (palmer-dinnerware.com, studied 30 Nov 2026). Pieces, names, copy, fonts and colours are Vogue Home's own.
   Routes (real addresses under the site's root, url.js): /  ·  boutique/ (grid)  ·  c/<collection>/ (its page, a grid of its pieces)  ·  f/<collection>/ (the free field, filtered)  ·  p/<piece>/  ·  maison/ */
(async () => {
'use strict';
gsap.registerPlugin(Flip, Draggable, InertiaPlugin);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const U = window.VHurl;   // the addresses: U.href('p', slug), U.parts(), U.is(href)
const money = n => n == null ? 'Prix sur demande' : n.toLocaleString('fr-FR').replace(/\s/g, '\u00a0') + '\u00a0MAD';
const P = Object.fromEntries(VH.products.map(p => [p.slug, p]));
const VIEW = Object.fromEntries(VH.products.flatMap(p => (p.views || []).map(v => [v.tag, p])));   // p.views: the same piece seen another way (the egg, open). A slide of its own on the PC, never « Dans le coffret »
const PV = s => P[s] || VIEW[s];
const SHOWN = VH.products.filter(p => !p.hide);   // p.hide: a single piece sold inside a set (it lives in the set's « more »), kept for the table builder only
const C = Object.fromEntries(VH.collections.map(c => [c.id, c]));
/* Baobab Collection has its own page (the showroom's wall, window.VHov.baobab): its pieces stay out of the field, the grid and the filter */
const COLS = VH.collections.filter(c => c.id !== 'baobab');
/* a family: the same piece in other colours or sizes, or the pieces of one series. Each keeps its own card, price and line
   in the selection; further down its page come the others (VH.fams names the section), and a tap opens one in place */
const FAMS = VH.fams || {}, FAM = Object.fromEntries(Object.entries(FAMS).map(([k, f]) => [k, (f.ids || []).filter(s => P[s])]));
const famKind = p => p.fam && FAM[p.fam]?.length > 1 ? FAMS[p.fam].kind : null;
/* one card per piece: a family of colours or sizes ('var') shows one of them on the field and in the grid, the others are
   swatches on its page. The one shown: the one a collection's lead names, else the first with a price, else the first */
const VARLEAD = {};
for (const [k, f] of Object.entries(FAMS)) if (f.kind === 'var') {
  const ids = FAM[k].filter(s => !P[s].hide); if (ids.length < 2) continue;
  const led = ids.find(s => (C[P[s].col]?.lead || []).includes(s)) || ids.find(s => P[s].price != null) || ids[0];
  ids.forEach(s => VARLEAD[s] = led);
}
const varCount = p => FAM[p.fam]?.filter(s => !P[s].hide).length || 1;
const varWord = p => { const lb = (FAMS[p.fam]?.lb || '').toLowerCase(); return /taille/.test(lb) && !/couleur/.test(lb) ? 'tailles' : /couleur/.test(lb) ? 'couleurs' : /finition/.test(lb) ? 'finitions' : /parfum/.test(lb) ? 'parfums' : 'modèles'; };
const CARD = SHOWN.filter(p => p.col !== 'baobab' && (!VARLEAD[p.slug] || VARLEAD[p.slug] === p.slug));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOVER = matchMedia('(hover: hover) and (pointer: fine)').matches;
const phone = () => innerWidth <= 760;
// a genuinely weak device (≤ 2 GB or ≤ 2 cores) gets solid paper under the buttons instead of a live blur of the moving field
if ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) document.documentElement.classList.add('lite');
const body = document.body, gridPage = $('#gridPage'), shift = $('#shift'), xp = $('#xp'), sec = $('#sec');
const UI = [$('#viewBtn'), $('#bar'), $('#zoom')];
const D = RM ? 0.001 : 1;                                    // duration multiplier
const fe = () => Math.round(Math.min(120, innerWidth * .12)) + 'px';   // how wide the field's moving edge feathers while it slides
const expoIO = gsap.parseEase('expo.inOut');
const expoShift = t => expoIO(Math.min(1, Math.max(0, (t * 1.1) - .1) / 1)); // Palmer's focus ease, shifted .1
history.scrollRestoration = 'manual';

/* a piece whose download fails is hidden (no grey broken frame) and fetched again: 3 tries over ~8 s */
document.addEventListener('error', e => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement)) return;
  const n = +(im.dataset.retry || 0), base = (im.getAttribute('src') || '').split('?')[0];
  if (im._full && base && base !== im._full) { im.src = im._full; return; }   // a field piece whose smaller copy is missing takes its full picture
  im.classList.add('miss');
  if (n >= 3 || !base) return;
  im.dataset.retry = n + 1;
  setTimeout(() => { im.src = base + '?r=' + (n + 1); }, [600, 2000, 5000][n]);
}, true);
document.addEventListener('load', e => { if (e.target instanceof HTMLImageElement) e.target.classList.remove('miss'); }, true);
let booting = true, open = null, isGrid = false, filter = null;

let F;
try { F = await (await fetch('img/f/index.json?v=56')).json(); }   // versioned with data.js: a cached list without a new piece would break it. index.html preloads the same URL: keep both stamps equal
catch (e) { F = Object.fromEntries(VH.products.map(p => { const i = p.top || p.img; return [p.slug, { src: i.src, w: i.w, h: i.h, pad: 0, cm: p.cmTop || p.cm }]; })); }

/* real size: share of a square box taken by the object's longest side (a 17 cm bowl ≈ 43 %, like Palmer) */
const frac = cm => cm <= 30 ? clamp(cm * .0255, .2, .765) : Math.min(.95, .765 + (cm - 30) * .004);
function place(img, slug, fixed = 0) {     // size a padded field image inside its square box, in % (fixed: same share for every piece)
  const f = F[slug], k = (fixed || frac(f.cm)) * (1 + 2 * (f.pad || 0)), m = Math.max(f.w, f.h);
  const w = k * f.w / m * 100, h = k * f.h / m * 100;   // centred by left/top, never by a CSS translate (GSAP folds that into its transform and can lose the y half)
  img.style.width = w + '%'; img.style.height = h + '%'; img.style.left = (100 - w) / 2 + '%'; img.style.top = (100 - h) / 2 + '%';
}
/* a copy of a piece that flies between the field and a sheet, above both: the sheet's panel ends at 60 % of the screen and clips what
   travels inside it, so the real image hides while its copy crosses that edge */
const flyers = new Set();
function flyer(img) {
  const r = img.getBoundingClientRect(), f = new Image(); f.alt = ''; f.className = 'flyer'; f.decoding = 'sync'; f.src = img.currentSrc || img.src;
  // a slide whose full picture is still on its way flies with the field's smaller copy, which the full one replaces as soon as it lands
  const lo = !(img.complete && img.naturalWidth) && bySlug[img.closest('.slide')?.dataset.s]?._img;
  if (lo?.complete && lo.naturalWidth) { f.src = lo.currentSrc; img.decode().then(() => { if (f.isConnected) f.src = img.currentSrc || img.src; }, () => { }); }
  Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  document.body.appendChild(f); img.style.visibility = 'hidden'; f._of = img; flyers.add(f); return f;
}
function land(f, show = true) { if (!flyers.delete(f)) return; if (show) f._of.style.visibility = ''; f.remove(); }
const landAll = () => [...flyers].forEach(f => land(f));
const objRect = (img, slug) => { const r = img.getBoundingClientRect(), s = 1 + 2 * (F[slug]?.pad || 0); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, m: Math.max(r.width, r.height) / s }; };

/* rolling labels: each letter doubled, rolls up on hover */
function roll(t, txt) {
  txt = txt ?? t.dataset.label ?? t.textContent.trim(); t.dataset.label = txt;
  t.innerHTML = `<span class="sr">${txt}</span><span aria-hidden="true" style="display:inline-flex">${[...txt].map((c, i) => { const g = c === ' ' ? '&nbsp;' : c; return `<span class="ch" style="--i:${i}"><span>${g}</span><span>${g}</span></span>`; }).join('')}</span>`;
}
const rollAll = (r = document) => $$('.t[data-label]', r).forEach(t => roll(t));
rollAll();

/* ───────── the pieces ───────── */
const ORDER = (() => {   // a fresh shuffle on every visit, every collection spread evenly through the whole field
  // (dealing them like cards left the tail all candles once the small collections ran out: Baobab is a third of the pieces)
  const shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const keyed = COLS.flatMap(c => {
    const l = shuffle(CARD.filter(p => p.col === c.id).map(p => p.slug));
    return l.map((s, k) => [s, (k + .15 + Math.random() * .7) / l.length]);   // k-th of n sits near k/n of the field, jittered
  });
  return keyed.sort((a, b) => a[1] - b[1]).map(e => e[0]);
})();
/* two of a kind next to each other in the field (same collection, family or shelf of the wall), left-right or up-down:
   the second trades places with a piece further on that fits both spots. nc = pieces per row */
const kin = (a, b) => { const p = a._p, q = b._p; return p.col === q.col || (p.fam && p.fam === q.fam) || (p.wall && p.wall === q.wall); };
function unclump(v, nc) {
  const ok = (e, i, skip) => [i % nc ? i - 1 : -1, i % nc < nc - 1 ? i + 1 : -1, i - nc, i + nc]
    .every(k => k < 0 || k >= v.length || k === skip || !kin(e, v[k]));
  for (let i = 1; i < v.length; i++) {
    if (ok(v[i], i, -1)) continue;
    for (let j = i + 1; j < v.length; j++) if (ok(v[j], i, j) && ok(v[i], j, i)) { [v[i], v[j]] = [v[j], v[i]]; break; }
  }
  return v;
}
/* the field never shows a piece bigger than its square (zoomed in, + 15 % under a desktop cursor): it loads the smallest copy
   from tools/field_sizes.py that is sharp at that size (F[slug].v lists them), the full picture otherwise.
   F[slug].src stays the full picture: the product page, the table and the search use it */
const DPR = Math.min(3, devicePixelRatio || 1);
let pickW = innerWidth;
function fieldSrc(slug) {
  const f = F[slug]; if (!f.v) return f.src;
  const need = innerWidth * (phone() ? .5 : .2) * frac(f.cm) * (1 + 2 * (f.pad || 0)) * DPR * (HOVER ? 1.15 : 1);
  const L = f.v.find(L => L >= need * .92);
  return L ? f.src.replace(/^img\/f\//, `img/f/${L}/`) : f.src;
}
const items = ORDER.map(slug => {
  const p = P[slug], a = document.createElement('a');
  a.className = 'it'; a.href = U.href('p', slug); a.dataset.slug = slug; a.setAttribute('role', 'listitem');
  a.setAttribute('aria-label', `${p.name}, ${money(p.price)}`); a.draggable = false;
  const im = new Image(); im.alt = ''; im.decoding = 'async'; im.draggable = false; place(im, slug); a.appendChild(im);
  a._p = p; a._img = im; a._shown = false; a._src = fieldSrc(slug); im._full = F[slug].src;   // the picture loads when the piece comes near the view (feed)
  im.addEventListener('load', feedSoon); im.addEventListener('error', feedSoon);   // a finished download frees its place in the queue
  return a;
});
const bySlug = Object.fromEntries(items.map(e => [e.dataset.slug, e]));
const live = () => items.filter(e => !e.classList.contains('out'));
let layoutAspect = 0;   // the screen's shape the field was laid out for
function columns() {
  const v = live(), n = v.length;
  // the field takes the screen's shape: as many screens across as down (a row and a column step by the same cell + gap), so
  // a drag goes as far sideways as up and down, and the zoomed-out field fills the screen instead of a strip in the middle.
  // (A cap of 12 columns made 380 pieces ~2 screens wide and ~10 tall.) A full rectangle: every column the same length
  layoutAspect = innerWidth / Math.max(1, innerHeight);
  const target = Math.sqrt(n * layoutAspect), max = phone() ? 16 : 40;
  let nc = clamp(Math.round(target), 1, max), best = Infinity;
  // an exact divisor only when it is near the target: 106 pieces = 2 × 53 would otherwise put the whole field in 2 columns
  for (let c = Math.max(2, nc - 3); c <= Math.min(max, nc + 3); c++) if (n % c === 0 && Math.abs(c - target) < best) { best = Math.abs(c - target); nc = c; }
  const cols = [...Array(nc)].map(() => { const d = document.createElement('div'); d.className = 'col'; return d; });
  unclump(v, nc).forEach((e, i) => cols[i % nc].appendChild(e));
  sec.replaceChildren(...cols);
  items.filter(e => e.classList.contains('out')).forEach(e => cols[0].appendChild(e));   // kept in the DOM, hidden
}
columns();

/* ───────── pop-in: pieces appear as they enter the view (back.out) ───────── */
function pop(list, { amount = 0, delay = 0, dur = .5 } = {}) {
  const imgs = list.map(e => { e._shown = true; return e._img; });
  if (!imgs.length) return;
  gsap.to(imgs, { scale: 1, duration: dur * D, ease: 'back.out(1.7)', delay: delay * D, stagger: RM ? 0 : { amount, from: 'random' }, overwrite: 'auto' });
}
/* where every piece sits inside the section, measured a few times a second instead of every frame: a piece's place on
   screen is then the section's own rectangle plus arithmetic, so a slow phone never reads 440 layouts per frame */
let geoAt = 0, geoN = -1;
function geoRefresh() {
  const sr = sec.getBoundingClientRect(), sc = sr.width / (sec.offsetWidth || 1) || 1;
  for (const e of items) { const r = e.getBoundingClientRect(); e._g = r.width ? [(r.left - sr.left) / sc, (r.top - sr.top) / sc, r.width / sc, r.height / sc] : null; }
  geoAt = performance.now(); geoN = live().length;
}
function geo() {   // the section's rectangle and scale, with the cache kept fresh
  if (performance.now() - geoAt > 330 || live().length !== geoN) geoRefresh();
  const sr = sec.getBoundingClientRect(); return { sr, sc: sr.width / (sec.offsetWidth || 1) || 1 };
}
function rectOf(e, { sr, sc }) { const g = e._g; if (!g) return null; const l = sr.left + g[0] * sc, t = sr.top + g[1] * sc, w = g[2] * sc, h = g[3] * sc; return { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }; }
const near = (r, m) => r && r.right > -m && r.left < innerWidth + m && r.bottom > -m && r.top < innerHeight + m;
/* pictures load for the pieces within about one screen of the view, ahead of the drag. What is on screen goes first, in
   waves from its centre; the ring around it follows a few at a time, nearest first, once the screen is served. (150 downloads
   started together shared the line: the first piece of a 4G phone arrived after ~3 s.) A piece can still be loaded by hand
   with e._fed = true; e._img.src = e._src */
let feedHold = false, feedT = 0;   // feedHold: a product opened by its link keeps the line for its own picture first
const RING = phone() ? 6 : 10, WAVE = phone() ? 12 : 18;   // downloads at once: around the screen / on it
function feed(fresh) {
  if (fresh) geoRefresh();
  if (feedHold) return;
  if (innerWidth > pickW * 1.1) {   // the window grew: a copy that is now too small gives way to a bigger one
    pickW = innerWidth;
    const px = s => +(s.match(/^img\/f\/(\d+)\//)?.[1] || 1e4);
    for (const e of items) { const s = fieldSrc(e.dataset.slug); if (px(s) > px(e._src)) { e._src = s; if (e._fed) e._img.src = s; } }
  }
  const G = geo(), m = Math.max(innerWidth, innerHeight) * .9, on = Math.min(innerWidth, innerHeight) * .1;
  const cx = innerWidth / 2, cy = innerHeight / 2, view = [], ring = [], now = performance.now();
  let busy = 0, waiting = 0;
  for (const e of items) {
    if (e._fed) { if (!e._img.complete && now - (e._at || 0) < 4000) { busy++; if (e._img.fetchPriority === 'high') waiting++; } continue; }   // a stalled download stops holding its place after 4 s
    const r = rectOf(e, G); if (!near(r, m)) continue;
    (near(r, on) ? view : ring).push([Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy), e]);
  }
  // the screen in waves from its centre (the opening shows four screens at once: ~75 pieces on a phone), then the ring
  if (view.length) { view.sort((a, b) => a[0] - b[0]); for (const [, e] of view.slice(0, Math.max(0, WAVE - waiting))) fetchPiece(e, 'high'); return; }
  if (waiting || busy >= RING || !ring.length) return;
  ring.sort((a, b) => a[0] - b[0]);
  for (const [, e] of ring.slice(0, RING - busy)) fetchPiece(e, 'low');
}
function fetchPiece(e, pri) { e._fed = true; e._at = performance.now(); e._img.fetchPriority = pri; e._img.src = e._src; }
// the field shows a smaller copy; the piece's page shows the full picture, so a hover or a touch fetches it ahead of the click
const warmed = new Set();
const warm = ev => { const it = ev.target.closest?.('.it'), s = it?.dataset.slug; if (s && !warmed.has(s) && it._src !== F[s].src) { warmed.add(s); new Image().src = F[s].src; } };
sec.addEventListener('pointerover', warm, { passive: true }); sec.addEventListener('pointerdown', warm, { passive: true });
function feedSoon() { if (!feedT) feedT = requestAnimationFrame(() => { feedT = 0; if (!isGrid) feed(); }); }
let lastCheck = 0, lastFeed = 0;   // every 120 ms, any piece that has come into view and not appeared yet pops in
gsap.ticker.add(() => {
  const now = performance.now();
  if (!isGrid && now - lastFeed > 140) { lastFeed = now; feed(); }
  if (now - lastCheck < 120 || booting || isGrid || zooming) return; lastCheck = now;
  const G = geo(), fresh = live().filter(e => !e._shown && e._fed && e._img.complete && near(rectOf(e, G), 40));   // a piece pops once its picture is there, not empty
  if (fresh.length) pop(fresh, { amount: Math.min(.5, fresh.length * .04) });
});
function inView(e, m = 0) { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > -m && r.left < innerWidth + m && r.bottom > -m && r.top < innerHeight + m; }

/* ───────── drag (bounded, inertia, eased) · wheel · zoom ───────── */
const ZOOM = [{ s: .3, d: 335 }, { s: .5, d: 200 }, { s: 1, d: 100 }];
let level = 2, zooming = false;
xp.style.translate = 'none'; gsap.set(xp, { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 1 });   // GSAP owns the centring so zoom can resize the wrapper
function dims(d) { xp.style.width = `calc(${d}vw + 2px)`; xp.style.height = `calc(${d}vh + 2px)`; }
function bounds() {
  const W = xp.offsetWidth, H = xp.offsetHeight, sw = sec.offsetWidth, sh = sec.offsetHeight;   // the section's own padding keeps the edge pieces clear of the bars
  let minX = W - sw, maxX = 0, minY = H - sh, maxY = 0;
  if (minX > maxX) minX = maxX = (W - sw) / 2;
  if (minY > maxY) minY = maxY = (H - sh) / 2;
  return { minX, maxX, minY, maxY };
}
const centre = () => ({ x: (xp.offsetWidth - sec.offsetWidth) / 2, y: (xp.offsetHeight - sec.offsetHeight) / 2 });
let B = bounds(), dragEndAt = 0;
const drag = Draggable.create(sec, {
  type: 'x,y', inertia: true, allowEventDefault: true, dragClickables: true, minimumMovement: 6,
  throwResistance: HOVER ? 8000 : 1000, edgeResistance: .9, bounds: B,
  onPress() { hideCursor(); },
  onDragStart() { xp.classList.add('dragging'); $('#hint').classList.add('gone'); },
  onDragEnd() { xp.classList.remove('dragging'); dragEndAt = performance.now(); },
})[0];
function setBounds() { B = bounds(); drag.applyBounds(B); }
function moveTo(x, y, dur = 0) {
  x = clamp(x, B.minX, B.maxX); y = clamp(y, B.minY, B.maxY);
  if (dur && !RM) { sec.classList.remove('ease'); gsap.to(sec, { x, y, duration: dur, ease: 'expo.inOut', onUpdate: () => drag.update(), onComplete: () => { drag.update(); sec.classList.add('ease'); } }); }
  else { gsap.set(sec, { x, y }); drag.update(); }
}
/* wheel and trackpad pan: the target moves, the section's own transition (.6s drag-easing) carries it.
   A pinch (ctrl + wheel in Chrome, gesture events in Safari) never reaches the browser's own page zoom. */
xp.addEventListener('wheel', e => {
  if (e.ctrlKey) { e.preventDefault(); if (!open && !booting && !isGrid) pinchBy(Math.exp(-e.deltaY * (e.deltaMode ? 16 : 1) * .01), e.clientX, e.clientY); return; }
  if (open || zooming || booting || isGrid) return;
  e.preventDefault(); hideCursor(); $('#hint').classList.add('gone');
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  if (drag.isThrowing) drag.endDrag?.(e);
  gsap.killTweensOf(sec);
  moveTo(gsap.getProperty(sec, 'x') - e.deltaX * k * .8, gsap.getProperty(sec, 'y') - e.deltaY * k * .8);
}, { passive: false });
let gsBase = 1;   // Safari's trackpad pinch
xp.addEventListener('gesturestart', e => { e.preventDefault(); gsBase = 1; });
xp.addEventListener('gesturechange', e => { e.preventDefault(); if (!open && !booting && !isGrid) { pinchBy(e.scale / gsBase, e.clientX, e.clientY); gsBase = e.scale; } });
xp.addEventListener('gestureend', e => e.preventDefault());

/* zoom: the field scales about a point that stays under the fingers (or the centre, for the buttons).
   The view is s·(T + p − W/2) from the centre C, with T the section's offset, W the window's width, p a point of the section.
   While zooming the window's origin moves to the anchor, so scaling never shifts it, and the window stops clipping
   so nothing at the edges is cut; at rest the origin is the centre again and T absorbs the difference. */
let pz = null, pzT = 0, settleAnim = null;
const C0 = () => ({ x: innerWidth / 2, y: innerHeight / 2 });
function zoomBegin(X, Y) {
  const s = gsap.getProperty(xp, 'scale'), C = C0(), W = xp.offsetWidth, H = xp.offsetHeight;
  const T = { x: gsap.getProperty(sec, 'x'), y: gsap.getProperty(sec, 'y') };
  const pa = { x: (X - C.x) / s - T.x + W / 2, y: (Y - C.y) / s - T.y + H / 2 };   // the section's point under the anchor
  const O = { x: X - C.x + W / 2, y: Y - C.y + H / 2 };
  zooming = true; drag.disable(); hideCursor(); $('#hint').classList.add('gone');
  gsap.killTweensOf(sec); sec.classList.remove('ease');
  gsap.set(sec, { x: O.x - pa.x, y: O.y - pa.y });   // with the origin at the anchor, this is the same view
  xp.style.transformOrigin = `${O.x}px ${O.y}px`; xp.classList.add('zooming');
  return { s0: s, s, X, Y, pa };
}
const tf = s => `translate(-50%, -50%) scale(${s})`;
const LO = ZOOM[0].s, HI = ZOOM[2].s;
function pinchBy(f, X, Y) {
  if (settleAnim) return;                      // a pinch during the settle waits for it
  if (!pz) { pz = zoomBegin(X, Y); xp.style.willChange = 'transform'; }   // the field is not repainted at every step of the fingers
  let s = pz.s * f;
  if (s > HI) s = HI + (s - HI) * .35; if (s < LO) s = LO - (LO - s) * .35;   // a little give past the ends
  pz.s = clamp(s, LO * .8, HI * 1.2); xp.style.transform = tf(pz.s);
  clearTimeout(pzT); pzT = setTimeout(() => { const z = pz; pz = null; zoomSettle(z, nearest(z), .55, 'cubic-bezier(.22, 1, .36, 1)'); }, 140);
}
function nearest(z) {   // the level nearest the fingers; a deliberate pinch always leaves the level it started on
  const ls = Math.log(z.s); let best = 0;
  ZOOM.forEach((l, i) => { if (Math.abs(Math.log(l.s) - ls) < Math.abs(Math.log(ZOOM[best].s) - ls)) best = i; });
  if (best === level && Math.abs(Math.log(z.s / z.s0)) > .08) best = clamp(level + (z.s > z.s0 ? 1 : -1), 0, 2);
  return best;
}
function zoomSettle(z, to, dur, easing) {
  const s2 = ZOOM[to].s, done = () => {
    settleAnim = null;
    const C = C0(); level = to; dims(ZOOM[to].d); const W = xp.offsetWidth, H = xp.offsetHeight;
    xp.style.willChange = ''; xp.style.transformOrigin = ''; xp.classList.remove('zooming');
    gsap.set(xp, { scale: s2 });   // GSAP writes the resting transform (centre origin) …
    gsap.set(sec, { x: (z.X - C.x) / s2 - z.pa.x + W / 2, y: (z.Y - C.y) / s2 - z.pa.y + H / 2 }); drag.update();   // … and the section keeps the anchor in place
    zoomButtons(); setBounds(); moveTo(drag.x, drag.y, .6); zooming = false; drag.enable(); pop(visible().filter(e => !e._shown));
  };
  xp.style.willChange = '';
  if (RM || !xp.animate) { done(); return; }
  const a = settleAnim = xp.animate([{ transform: tf(z.s) }, { transform: tf(s2) }], { duration: dur * 1000, easing });   // on the compositor
  a.onfinish = () => { done(); a.cancel(); };   // the resting transform is written before the animation lets go: no frame in between
}
function zoomStep(dir) {   // the − / + buttons: about the centre
  const to = clamp(level + dir, 0, 2); if (to === level || zooming || open || booting) return;
  const C = C0(); zoomSettle(zoomBegin(C.x, C.y), to, 1.1, 'cubic-bezier(0.87, 0, 0.13, 1)');
}
/* the field's zoom runs on the compositor (Web Animations), not frame by frame from JS: Chrome paints the field once at the
   largest scale and only moves those pixels, where a JS-driven scale repainted the whole retina field every frame and left
   unpainted tiles showing as blank paper with pieces cut by a hard edge. GSAP keeps owning the resting transform. */
function zoomXp(from, to, { duration, delay = 0, onComplete } = {}) {
  if (RM || !xp.animate) { gsap.set(xp, { scale: to }); onComplete?.(); return; }
  const tf = s => `translate(-50%, -50%) scale(${s})`;
  const a = xp.animate([{ transform: tf(from) }, { transform: tf(to) }], { duration: duration * 1000, delay: delay * 1000, easing: 'cubic-bezier(0.87, 0, 0.13, 1)', fill: 'backwards' });   // ≈ expo.inOut
  a.onfinish = () => { gsap.set(xp, { scale: to }); a.cancel(); onComplete?.(); };
}
function zoomButtons() { $('#zIn').classList.toggle('off', level === 2); $('#zOut').classList.toggle('off', level === 0); $('#zIn').disabled = level === 2; $('#zOut').disabled = level === 0; }
$('#zIn').onclick = () => zoomStep(1); $('#zOut').onclick = () => zoomStep(-1);
const visible = () => live().filter(e => inView(e, 50));

/* keyboard: arrows pan, a focused piece comes into view */
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (body.classList.contains('cart-open')) toggleCart(false); else if (open) closeFocus(); else closeGroups(); return; }
  if (open && !open.maison && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); goSlide(carIdx + (e.key === 'ArrowDown' ? 1 : -1)); return; }
  if (isGrid || open || booting || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const m = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (m) { e.preventDefault(); moveTo(drag.x + m[0] * 200, drag.y + m[1] * 200); }
});
function bringIntoView(it) {
  const r = it.getBoundingClientRect(), s = ZOOM[level].s;
  if (r.left < 40 || r.right > innerWidth - 40 || r.top < 90 || r.bottom > innerHeight - 90)
    moveTo(drag.x - (r.left + r.width / 2 - innerWidth / 2) / s, drag.y - (r.top + r.height / 2 - innerHeight / 2) / s);
}
let quietFocus = false;   // focus handed back after closing a panel must not move the field
sec.addEventListener('focusin', e => { const it = e.target.closest('.it'); if (!it || booting || open || quietFocus) return; if (!it._shown) pop([it]); bringIntoView(it); });

/* ───────── cursor label + proximity swell (desktop pointers only) ───────── */
const cur = $('#cursor'), curT = $('span', cur);
const cx = gsap.quickTo(cur, 'x', { duration: .5, ease: 'power3' }), cy = gsap.quickTo(cur, 'y', { duration: .5, ease: 'power3' });
let curOn = null, lastSwell = 0;
function hideCursor() { cur.classList.remove('on'); curOn = null; }
function showCursor(txt) { if (curT.textContent !== txt) curT.textContent = txt; cur.classList.add('on'); }
if (HOVER) addEventListener('mousemove', e => {
  cx(e.clientX); cy(e.clientY);
  if (open || booting || zooming || drag.isPressed || body.classList.contains('cart-open')) { if (curOn) hideCursor(); return; }
  const t = isGrid ? e.target.closest?.('.card, .pt') : e.target.closest?.('.it');
  if (t) { curOn = t; showCursor(!isGrid ? t._p.name : t.dataset.col ? C[t.dataset.col].name : P[t.dataset.s].name); } else if (curOn) hideCursor();
  const now = performance.now();
  if (!isGrid && now - lastSwell > 100) {                    // throttled to 100 ms, 350 px reach, up to +15 %
    lastSwell = now;
    for (const it of live()) {
      const r = it.getBoundingClientRect(); if (r.right < -350 || r.left > innerWidth + 350 || r.bottom < -350 || r.top > innerHeight + 350) continue;
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      const s = d < 350 ? 1 + (1 - d / 350) * .15 : 1;
      if (Math.abs((it._s || 1) - s) < .004) continue; it._s = s;
      gsap.to(it, { scale: s, duration: d < 350 ? .6 : 1, ease: 'power3', overwrite: 'auto' });
    }
  }
});
document.addEventListener('mouseleave', hideCursor);
const unswell = () => { items.forEach(e => e._s = 1); gsap.to(items, { scale: 1, duration: .4, overwrite: 'auto' }); };

/* ───────── the mark holds its ground: pieces part around the logo as the field moves under it ───────── */
// every frame, a piece near the logo is pushed out along the line from the logo's centre until its edge clears the mark,
// with a soft reach beyond it so the field bends before it touches; it eases back when the logo has passed. The push goes on
// the picture (x / y), never on the cell, so Flip, the swell and the pop keep their own transforms. The logo's halo follows.
const mark = $('.brand');
const AV = { pad: 8, soft: 150, give: .3, ease: RM ? 1 : .16 };
let avOn = false, avKey = '', avMoving = false;
gsap.ticker.add(() => {
  const run = !isGrid && !open && !body.classList.contains('ov-open');
  if (!run) { avKey = ''; if (avOn) { avOn = false; items.forEach(e => { if (e._ax || e._ay) { e._ax = e._ay = 0; gsap.set(e._img, { x: 0, y: 0 }); } }); mark.style.setProperty('--near', 0); } return; }
  avOn = true;
  const m = mark.getBoundingClientRect(); if (!m.width) return;
  const G = geo(), key = `${G.sr.left.toFixed(1)},${G.sr.top.toFixed(1)},${G.sc.toFixed(4)},${m.left.toFixed(1)},${m.top.toFixed(1)}`;
  if (key === avKey && !avMoving) return;   // the field and the logo are still and every piece has settled: nothing to do this frame
  avKey = key; avMoving = false;
  const mx = m.left + m.width / 2, my = m.top + m.height / 2, R = m.width / 2 + AV.pad, s = ZOOM[level].s || 1;
  let near = 0;
  for (const e of live()) {
    const r = rectOf(e, G);
    let tx = 0, ty = 0;
    if (r && r.width && r.bottom > -200 && r.top < my + R + 400 && r.right > mx - R - 600 && r.left < mx + R + 600) {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, f = F[e.dataset.slug];
      const ir = r.width * frac(f.cm) / 2 * .92;                       // the object's own radius, not its square cell
      let dx = cx - mx, dy = cy - my, d = Math.hypot(dx, dy); if (d < .5) { dx = 0; dy = 1; d = 1; }
      const over = R + ir - d, S = AV.soft;
      const push = over > 0 ? over + S * AV.give : over > -S ? S * AV.give * (1 + over / S) ** 2 : 0;
      if (push) { tx = dx / d * push / s; ty = dy / d * push / s; near = Math.max(near, Math.min(1, push / (ir + R))); }
    }
    const ax = e._ax || 0, ay = e._ay || 0;
    if (!tx && !ty && !ax && !ay) continue;
    const nx = ax + (tx - ax) * AV.ease, ny = ay + (ty - ay) * AV.ease;
    e._ax = Math.abs(nx - tx) < .05 ? tx : nx; e._ay = Math.abs(ny - ty) < .05 ? ty : ny;
    if (e._ax !== tx || e._ay !== ty) avMoving = true;
    gsap.set(e._img, { x: e._ax, y: e._ay, force3D: !!(e._ax || e._ay) });   // its own layer only while it is pushed aside
  }
  const prev = +mark.style.getPropertyValue('--near') || 0, nn = prev + (near - prev) * (RM ? 1 : .12);
  mark.style.setProperty('--near', nn < .002 ? 0 : nn.toFixed(3));
});

/* clicks on pieces: a drag never opens anything; keyboard Enter and plain clicks do */
document.addEventListener('click', e => {
  const it = e.target.closest('.it'); if (!it) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
  e.preventDefault();
  if (performance.now() - dragEndAt < 250 || booting || zooming || body.classList.contains('focus')) return;
  focusOn(it.dataset.slug);
});

/* ───────── focus: the collection opens at the left, the field steps aside 60 % ───────── */
const focusEl = $('#focus'), fIn = $('#fIn'), car = $('#car'), marq = $('#marq'), ctx = $('#ctx'), ctas = $('#fCtas'), fClose = $('#fClose'), fTitle = $('#fTitle'), fInfo = $('#fInfo'), fKicker = $('#fKicker'), fBand = $('#fBand'), fHead = $('#fHead');
let carDrag = null, carIdx = 0, focusTl = null;
const slideH = () => car.firstElementChild ? car.firstElementChild.offsetHeight : innerWidth * .4;
function splitTitle(txt) {
  fTitle.innerHTML = txt.split(' ').map(w => `<span class="w">${[...w].map(c => `<span class="c">${c}</span>`).join('')}</span>`).join(' ');
  fTitle.setAttribute('aria-label', txt);
  return $$('.c', fTitle);
}
/* the band: the price, then the colour shown and what the piece is, on one quiet line */
/* the showroom answers on WhatsApp: a piece without a price can be asked about, a piece can be sent to someone, and until the
   shop's order line is connected (ORDER_URL) an order leaves as a WhatsApp message already written */
const WA_NUM = '212661507462', waTo = t => `https://wa.me/${WA_NUM}?text=${encodeURIComponent(t)}`;
const pageOf = s => new URL(U.href('p', s), location.href).href;
const askPrice = p => `<a class="ask" href="${waTo(`Bonjour Vogue Home, quel est le prix de « ${p.name} » ? ${pageOf(p.slug)}`)}" target="_blank" rel="noopener">demander le prix</a>`;
function setCtx(p) { const v = famKind(p) === 'var' && p.alt; ctx.innerHTML = `<span class="pr">${money(p.price)}${p.price == null ? askPrice(p) : ''}</span><span class="su">${v ? `<b>${p.alt}</b> · ` : ''}${p.sub}</span>`; }
function fadeSlides() {   // only the piece in the window shows; the next one fades in as it slides up
  if (phone()) return;
  const h = slideH(), y = gsap.getProperty(car, 'y');
  [...car.children].forEach((sl, i) => { sl.style.opacity = clamp(1 - Math.abs(i * h + y) / (h * .55), 0, 1); });
}
/* the pinned head: the collection and the name stay at the top while the page scrolls under them. Its paper and the soft fade
   beneath it only appear once the page has moved (at rest the panel looks exactly as it opens), and the name shrinks as it pins */
function headSync() {
  const top = open && !open.maison ? fIn.scrollTop : 0, ph = phone();
  const p = clamp(top / (ph ? 140 : 240), 0, 1);
  fHead.style.setProperty('--p', p.toFixed(3));
  focusEl.classList.toggle('scrolled', top > 4);
}
function fitTitle() {   // on a computer the name always fits the panel on one line; measured at full size, then the head takes its height
  fTitle.style.removeProperty('--fs'); fTitle.style.removeProperty('--lh');
  fHead.style.height = ''; fHead.style.setProperty('--p', 0); fTitle.style.setProperty('--k', 1);
  if (!phone()) {
    const room = focusEl.clientWidth - 30, w = fTitle.scrollWidth;
    if (w > room) { const fs = parseFloat(getComputedStyle(fTitle).fontSize) * room / w; fTitle.style.setProperty('--fs', fs + 'px'); fTitle.style.setProperty('--lh', (fs * .9) + 'px'); }
  }
  fHead.style.height = fHead.offsetHeight + 'px';   // the head keeps its full height in the page: shrinking, it uncovers the piece instead of pulling the page up
  headSync(); maisonFit();
}
function maisonFit() {   // la maison's text scrolls up under the title and is cut exactly on its baseline, whatever size the title takes
  const m = $('#maison'); if (m.hidden) return;
  const mk = document.createElement('span'); mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  fTitle.appendChild(mk); const base = mk.getBoundingClientRect().top - fIn.getBoundingClientRect().top; mk.remove();
  m.style.top = Math.round(base) + 'px';
}
function fitMarq() {   // on a computer the column of colours stands on the price band and shows whole thumbnails only
  const l = $('.mq-l', marq); if (!l) return;
  if (phone()) { l.style.height = ''; return; }
  const lb = $('.mq-lb', marq), lbH = lb && lb.offsetHeight ? lb.offsetHeight + 14 : 0, n = $$('button', l).length;
  const fit = clamp(Math.floor((innerHeight - 100 - 250 - lbH + 12) / 96), 1, n);
  l.style.height = fit * 96 - 12 + 'px';
}
function goSlide(i, { anim = true } = {}) {
  if (!open || open.maison) return;
  const mates = open.mates; carIdx = clamp(i, 0, mates.length - 1);
  const p = PV(mates[carIdx]); open.slug = p.slug; setCtx(p);
  if (open.shown && open.shown !== p.slug) { open.shown = p.slug; renderInfo(p); open.revealed = false; splitTitle(p.name); fitTitle(); }   // another colour: its own name, price and words
  const bs = $$('button', marq), lb = $('.mq-lb b', marq);
  bs.forEach((b, j) => b.setAttribute('aria-current', j === carIdx));
  if (lb && bs[carIdx]) lb.textContent = bs[carIdx].getAttribute('aria-label');   // the colour shown, named above the thumbnails
  if (phone()) {   // on a phone the colours swap in place under the thumbnails, nothing slides
    [...car.children].forEach((sl, j) => { sl.hidden = j !== carIdx; sl.style.opacity = 1; }); gsap.set(car, { y: 0 });
    if (!U.is(U.href('p', p.slug))) history.replaceState(history.state, '', U.href('p', p.slug));
    return;
  }
  const y = -carIdx * slideH();
  if (anim && !RM) gsap.to(car, { y, duration: .9, ease: 'power3.out', overwrite: true, onUpdate: () => { carDrag?.update(); fadeSlides(); } }); else { gsap.set(car, { y }); carDrag?.update(); fadeSlides(); }
  fitMarq();
  const l = $('.mq-l', marq), room = l ? l.clientHeight : 0, step = 96;
  if (room) gsap.to(bs, { y: -Math.max(0, Math.min(carIdx + 2, bs.length) * step - 12 - room), duration: .6 * D, ease: 'power3.out' });
  if (!U.is(U.href('p', p.slug))) history.replaceState(history.state, '', U.href('p', p.slug));
}
function buildCarousel(p) {   // one piece per page, or, for a piece in several colours or sizes, all of them like Palmer
  const mates = (famKind(p) === 'var' ? FAM[p.fam] : [p.slug]).flatMap(s => [s, ...(P[s].views || []).map(v => v.tag).filter(t => F[t])]);
  const cmOf = s => VIEW[s] ? F[s].cm : P[s].cm, tall = Math.max(...mates.map(cmOf));
  const lbOf = s => VIEW[s] ? VIEW[s].views.find(v => v.tag === s).label : P[s].alt || P[s].name;
  car.innerHTML = mates.map(s => `<div class="slide" data-s="${s}"><div class="sq"><img alt="${VIEW[s] ? VIEW[s].name + ', ' + lbOf(s) : P[s].name}" src="${F[s].src}" draggable="false"></div></div>`).join('');
  $$('.slide img', car).forEach((im, i) => place(im, mates[i], .8 * (cmOf(mates[i]) / tall) ** .35));   // shown large; a smaller size still reads smaller, never tiny (a 6 cm candle beside a 14 cm one: 60 %, not 34 %)
  const n = famKind(p) === 'var' ? FAM[p.fam].length : 0, cnt = n ? `${n} ${FAMS[p.fam].lb.replace(/^autres\s+/i, '')}` : '';   // « 6 couleurs », « 3 tailles »
  marq.innerHTML = mates.length > 1 ? `<p class="mq-lb${cnt ? '' : ' solo'}"><b></b>${cnt ? `<span>${cnt}</span>` : ''}</p><div class="mq-l">${mates.map((s, i) => `<button data-i="${i}" aria-label="${lbOf(s)}" title="${lbOf(s)}"><img src="${F[s].src}" alt=""></button>`).join('')}</div>` : '';
  $$('button', marq).forEach(b => b.onclick = () => goSlide(+b.dataset.i));
  marq.hidden = mates.length < 2;
  return mates;
}
function together(p) {   // « Achetés ensemble »: a piece from a table the showroom dressed shows the whole table, every piece a link
  const t = p.table && window.VHtables?.find(x => x.id === p.table);
  const ss = t ? t.picks.filter(s => P[s] && F[s] && !(P[s].set && t.picks.includes(P[s].set))) : [];   // a piece sold only inside its set shows through the set
  if (ss.length < 2) return '';
  return `<section class="together rv"><h3 class="lb">Achetés ensemble</h3><p class="tg-sub">${t.name}, dressée au showroom pour ${t.seats} convives</p>
    <div class="tg-list">${ss.map(s => `<a class="tg-it${s === p.slug ? ' here' : ''}" href="${U.href('p', s)}" data-s="${s}"${s === p.slug ? ' aria-current="true"' : ''}><span class="th"><img alt="" src="${F[s].src}"></span><span class="nm">${P[s].name}</span><span class="pr">${s === p.slug ? 'cette pièce' : money(P[s].price)}</span></a>`).join('')}</div>
    <div class="tg-bt"><button type="button" class="sb dark r tg-add"><span class="t" data-label="ajouter toute la table"></span><span class="ic" aria-hidden="true">+</span></button><a class="sb light r to-table" href="${U.href('table', t.id)}"><span class="t" data-label="voir la table dressée"></span><span class="ic" aria-hidden="true">→</span></a></div></section>`;
}
function switchVar(s) {   // another piece of the family: back to the top, the piece crossfades, title, price and words follow
  if (!open || open.maison || open.slug === s || !P[s]) return;
  const p = P[s], t0 = performance.now();
  const swap = () => {
    open.shown = s; open.mates = buildCarousel(p); gsap.set(marq, { opacity: 1 }); goSlide(open.mates.indexOf(s), { anim: false }); renderInfo(p); open.revealed = false;
    if (open.mates.length > 1) makeCarDrag(); else { carDrag?.kill(); carDrag = null; }
    splitTitle(p.name); fitTitle();
    if (!RM) gsap.fromTo($('.slide img', car), { opacity: 0, scale: .92 }, { opacity: 1, scale: 1, duration: .6, ease: 'power3.out' });
  };
  fIn.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
  (function wait() { if (fIn.scrollTop < 2 || performance.now() - t0 > 900) swap(); else requestAnimationFrame(wait); })();
}
/* the same four promises on every piece: what it costs to bring it home, how it is paid, how it leaves the shop, where to see it */
const SVC = [['Livraison', 'Tanger 20 MAD', 'partout au Maroc 35 MAD'], ['Paiement', 'À la livraison', 'rien à régler en ligne'],
  ['Emballage', 'Cadeau, offert', 'avec une carte écrite à la main'], ['Showroom', 'À Tanger', 'avenue Youssef Ibn Tachfine']];
function renderInfo(p) {   // the band: the price and two ways to buy. Under the piece: the service, the story, the set, the details, the family, the table
  setCtx(p);
  const short = phone() || focusEl.clientWidth < 700;
  ctas.innerHTML = `<button class="sb light r add" aria-label="Ajouter à la sélection"><span class="t" data-label="${short ? 'ajouter' : 'ajouter à la sélection'}"></span><span class="ic" aria-hidden="true">+</span></button>`
    + `<button class="sb dark r buy-now" aria-label="Commander, paiement à la livraison"><span class="t" data-label="commander"></span><span class="ic" aria-hidden="true">→</span></button>`;
  const blk = (cls, lb, html) => `<section class="${cls} rv"><h3 class="lb">${lb}</h3>${html}</section>`;
  const words = t => t.split(' ').map(w => `<span class="w"><span class="c">${w}</span></span>`).join(' ');
  const fig = (im, cls = 'whole') => `<figure class="${cls}"><img src="${im.src}" alt="" loading="lazy" style="aspect-ratio:${im.w}/${im.h}"><figcaption>${im.label}</figcaption></figure>`;
  // a set, like Palmer: the other pieces follow the first one down the page, each as large as it, at its own size beside it
  // (softened like the colours, so a dessert plate under a dinner plate still reads). The visitor scrolls them; nothing snaps
  const rn = m => { const s = Math.min(.9, .8 * ((m.cm || p.cm) / p.cm) ** .35), k = Math.max(m.w, m.h), w = s * m.w / k * 100, h = s * m.h / k * 100;
    return `<figure class="rn"><span class="sq"><img src="${m.src}" alt="${m.label}" loading="lazy" draggable="false" style="width:${w}%;height:${h}%;left:${(100 - w) / 2}%;top:${(100 - h) / 2}%"></span><figcaption>${m.label}</figcaption></figure>`; };
  const sibs = famKind(p) === 'with' ? FAM[p.fam].filter(s => s !== p.slug) : [];
  const rows = [...(p.size ? [['Taille', p.size]] : []), ...(p.ref ? [['Réf.', p.ref]] : []), ...(p.wall ? [['Au showroom', `<a class="to-wall" href="${U.href('baobab', p.slug)}">voir sur le mur Baobab</a>`]] : [])];
  fInfo.innerHTML = `<div class="buy"><p class="pr">${money(p.price)}${p.price == null ? askPrice(p) : ''}</p><p class="su">${p.sub}</p></div>`
    + (p.more?.length ? `<div class="run" aria-label="Dans le coffret">${p.more.map(rn).join('')}</div>` : '')
    + blk('svc', 'Le service', `<dl>${SVC.map(([k, a, b], i) => `<div><dt>${k}</dt><dd>${i === 3 ? `<a class="to-maison" href="${U.href('maison')}">${a}<i class="ar" aria-hidden="true">→</i><small>${b}</small></a>` : `${a}<small>${b}</small>`}</dd></div>`).join('')}</dl>`)
    + blk('story', 'La pièce', `<p class="ds">${words(p.desc)}</p>`
      + (rows.length ? `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '')
      + `<p class="asks"><a href="${waTo(`Bonjour Vogue Home, j’ai une question sur « ${p.name} » : ${pageOf(p.slug)}`)}" target="_blank" rel="noopener">Une question sur cette pièce ? Écrivez au showroom</a><button type="button" class="share">Envoyer à un proche</button></p>`)
    + (p.more?.length && p.whole ? blk('set', 'Dans le coffret', fig(p.whole)) : '')
    + (p.box ? blk('boxed', 'Livré dans son coffret', fig(p.box)) : '')
    + (sibs.length ? blk('fam', FAMS[p.fam].lb, `<div class="tg-list">${sibs.map(s => `<button type="button" class="tg-it alt" data-s="${s}"><span class="th"><img alt="" src="${(F[s] || P[s].img).src}" loading="lazy"></span><span class="nm">${P[s].name}</span><span class="pr">${money(P[s].price)}</span></button>`).join('')}</div>`) : '')
    + together(p);
  $$('.tg-it .th img', fInfo).forEach(im => { const s = im.closest('.tg-it').dataset.s; if (F[s]) place(im, s, .78); else im.classList.add('fit'); });
  $$('.together .tg-it', fInfo).forEach(a => a.onclick = e => { e.preventDefault(); if (a.dataset.s !== p.slug) focusOn(a.dataset.s); });
  $$('.tg-add', fInfo).forEach(b => b.onclick = () => {   // the whole table, as dressed: one of each centre piece, the rest for every seat
    const t = window.VHtables.find(x => x.id === p.table);
    window.VHtableLines(t.id).forEach(l => addToCart(l.slug, l.n));
    toast(`${t.name} · ajoutée à votre sélection`); flyToBag();
  });
  if ($('.together', fInfo)) rollAll($('.together', fInfo));
  $$('.to-wall', fInfo).forEach(a => a.onclick = e => { e.preventDefault(); closeFocus(); setTimeout(() => window.VHopen?.('baobab', p.slug), 120); });
  $$('.to-table', fInfo).forEach(a => a.onclick = e => { e.preventDefault(); closeFocus(); setTimeout(() => window.VHopen?.('table', p.table), 120); });
  $$('.to-maison', fInfo).forEach(a => a.onclick = e => { e.preventDefault(); openPanel({ title: 'La maison', maison: true }); });
  $$('.fam .alt', fInfo).forEach(b => b.onclick = () => switchVar(b.dataset.s));
  $$('.share', fInfo).forEach(b => b.onclick = () => {   // a phone's own share sheet, otherwise WhatsApp with the piece's link
    const url = pageOf(p.slug), text = `${p.name} · Vogue Home`;
    if (navigator.share && (phone() || matchMedia('(pointer:coarse)').matches)) navigator.share({ title: text, text, url }).catch(() => { });
    else window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`, '_blank', 'noopener');
  });
  rollAll(ctas);
  $$('.add', ctas).forEach(b => { b.onclick = () => { addToCart(open?.slug || p.slug, 1); flyToBag(); }; });
  // « commander »: the cash-on-delivery form when the site has one, otherwise the piece goes into the selection and the selection opens
  $$('.buy-now', ctas).forEach(b => { b.onclick = () => { const s = open?.slug || p.slug; if (typeof window.VHbuyNow === 'function') window.VHbuyNow(s); else { addToCart(s, 1); $('#bagBtn').click(); } }; });
  const bb = p.col === 'baobab';
  fKicker.textContent = bb ? 'Baobab Collection' : C[p.col].name; fKicker.href = bb ? U.href('baobab') : U.href('c', p.col);
  fKicker.onclick = e => {   // closing steps back in history first; the filter waits for that step or Back would erase it
    e.preventDefault(); const pushed = open?.pushed; closeFocus();
    const go = () => bb ? setTimeout(() => window.VHopen?.('baobab', p.slug), 120) : openCollection(p.col);
    if (pushed) addEventListener('popstate', go, { once: true }); else go();
  };
  prepReveal(); runSync();
  if (open?.ready) requestAnimationFrame(checkReveal);   // another colour while the sheet is open: what is already in view comes back at once
}
function prepReveal() {   // every block under the first screen waits, hidden, until it scrolls into view
  if (!open?.ready) gsap.set($('.buy', fInfo), { opacity: 0 });   // on a phone the price fades in with the band, as the sheet opens
  if (RM) return;
  const rv = $$('.rv', fInfo);
  gsap.set(rv, { opacity: 0, y: 26 });
  gsap.set($$('.ds .c', fInfo), { yPercent: 110 });
}
function checkReveal() {   // a block rises as it comes in, the words of the story climbing out of their lines
  if (!open || open.maison || !open.ready) return;
  const lim = innerHeight * .9;
  for (const el of $$('.rv:not(.in)', fInfo)) {
    const r = el.getBoundingClientRect();
    if (!r.height || r.top > lim) continue;
    el.classList.add('in');
    if (RM) continue;
    const tl = gsap.timeline();
    tl.to(el, { opacity: 1, y: 0, duration: .8 * D, ease: 'power3.out' }, 0);
    const cs = $$('.ds .c', el); if (cs.length) tl.to(cs, { yPercent: 0, duration: 1 * D, ease: 'power4.out', stagger: .012 * D }, .05 * D);
  }
}
function runSync() {   // a piece of the set rises and settles as the visitor scrolls it up into the window, only as far as they scroll it
  const fs = $$('.run .rn', fInfo); if (!fs.length) return;
  const vh = innerHeight;
  for (const f of fs) {
    const r = f.getBoundingClientRect(), t = RM ? 1 : clamp((vh - r.top) / (r.height * .8), 0, 1), e = 1 - (1 - t) ** 3;
    f.style.setProperty('--t', e.toFixed(3));
  }
}
let fRaf = 0;
fIn.addEventListener('scroll', () => { if (fRaf) return; fRaf = requestAnimationFrame(() => { fRaf = 0; headSync(); checkReveal(); runSync(); }); }, { passive: true });
function ctaHTML(maison) {
  return maison
    ? `<a class="sb dark cta" href="https://wa.me/212661507462" target="_blank" rel="noopener"><span class="t" data-label="nous écrire"></span><span class="ic" aria-hidden="true">→</span></a>`
    : '';
}
const brandEl = $('#nav .brand');
const brandAway = col => col && phone() ? { autoAlpha: 0, duration: .6 * D, ease: 'power2.out' } : { x: () => innerWidth * (phone() ? 1 : .6), duration: 1.5 * D, ease: expoShift };
function openPanel({ title, slug = null, maison = false, push = true, col = null }) {
  const wasPushed = open?.pushed;
  if (body.classList.contains('cart-open')) toggleCart(false, true);
  if (open) closeFocus('swap');
  closeGroups(); hideCursor(); unswell(); drag.disable(); gsap.killTweensOf(sec);
  const p = slug && P[slug];
  const tile = col && slug && $(`.pt[data-s="${slug}"] img`, gCol);   // from a collection's page the piece flies out of its tile
  open = { slug, maison, mates: [], pushed: !!wasPushed, src: p ? (col ? (tile ? { _img: tile } : null) : bySlug[slug]) : null, fromCol: col };
  const mv = col ? gridPage : shift;
  const hash = maison ? U.href('maison') : U.href('p', slug);
  if (push && !wasPushed && !U.is(hash)) { history.pushState({ f: 1 }, '', hash); open.pushed = true; }
  else history.replaceState(history.state, '', hash);
  $('#maison').hidden = !maison; car.hidden = maison; marq.hidden = true; ctx.hidden = maison; open.shown = slug; fInfo.hidden = maison; fKicker.hidden = maison; fBand.hidden = false; fBand.classList.toggle('prod', !maison);
  if (maison) renderMaison(); else { open.mates = buildCarousel(p); renderInfo(p); }
  if (maison) { ctas.innerHTML = ctaHTML(true); rollAll(ctas); }
  const chars = splitTitle(title);
  landAll(); body.classList.add('focus'); hdrSync(true); fitTitle(); document.fonts?.ready.then(() => { if (open) fitTitle(); });   // measure again once the face has loaded
  focusEl.setAttribute('aria-hidden', 'false'); focusEl.inert = false; fClose.inert = false;
  gsap.set(fIn, { clearProps: 'transform' }); gsap.set(car, { y: 0 }); carIdx = 0;
  if (!maison) goSlide(Math.max(0, open.mates.indexOf(slug)), { anim: false });
  gsap.set([marq, ctx], { opacity: 0 }); gsap.set(fClose, { scale: 0, opacity: 0 }); fIn.scrollTop = 0; headSync();
  // a piece is open: the menu, the filter and the zoom stay away until it closes. A fade-in still on its way (the opening of the site,
  // the close of the piece before) is cancelled, and the class keeps them hidden and out of the buttons' way whatever else plays
  gsap.killTweensOf(UI); body.classList.add('ui-off');
  const tl = focusTl = gsap.timeline();
  tl.to(UI, { y: 50, opacity: 0, duration: .5 * D, ease: 'cubic.in', pointerEvents: 'none' }, .1 * D);
  // nothing hard-edged crosses the pieces while they slide: the divider and the price band's paper arrive once the field has landed
  gsap.set(fBand, { opacity: 0 }); tl.to(fBand, { opacity: 1, duration: .5 * D, ease: 'power2.out' }, 1.2 * D);
  mv.classList.add('fe'); tl.fromTo(mv, { '--fe': '0px' }, { '--fe': fe(), duration: .35 * D, ease: 'power2.out' }, 0);   // the moving edge is feathered: pieces fade into the paper instead of being sliced
  tl.to(mv, { '--fe': '0px', duration: .3 * D, ease: 'power2.in' }, 1.2 * D);
  tl.add(() => { mv.classList.remove('fe'); if (open) mv.classList.add('aside'); }, 1.5 * D);
  if (col && phone()) tl.to(mv, { autoAlpha: 0, duration: .6 * D, ease: 'power2.out' }, 0);   // a phone's sheet covers the screen: the page fades instead of sliding, which would widen a phone's layout viewport
  else tl.to(mv, { xPercent: phone() ? 100 : 60, duration: 1.5 * D, ease: expoShift }, 0);
  tl.to(brandEl, brandAway(col), 0);   // the logo is part of the page: it goes with it, the sheet never carries it
  tl.from(chars, { yPercent: 110, duration: .9 * D, ease: 'power4.out', stagger: .025 * D }, .95 * D);
  if (!maison) {
    const src = open.src, first = $$('.slide img', car)[carIdx];   // the other colours wait at full size, out of the window
    if (src && !phone() && !RM) {                     // the clicked piece grows from its square into the first slide
      const a = objRect(src._img, slug), b = objRect(first, slug), fl = flyer(first);
      gsap.set(src._img, { opacity: 0 });
      tl.fromTo(fl, { x: a.cx - b.cx, y: a.cy - b.cy, scale: a.m / b.m }, { x: 0, y: 0, scale: 1, duration: 1.05 * D, ease: 'power4.inOut', onComplete: () => land(fl) }, .1 * D);
    } else tl.fromTo(first, { scale: 0 }, { scale: 1, duration: .6 * D, ease: 'back.out(1.7)' }, .5 * D);
    tl.fromTo(fKicker, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .6 * D, ease: 'power3.out' }, .85 * D);
    tl.to([ctx, marq, $('.buy', fInfo)], { opacity: 1, duration: .6 * D, ease: 'power2.out' }, 1.35 * D);   // on a phone the price sits under the piece
    if (open.mates.length > 1) makeCarDrag();
    tl.add(() => dispatchEvent(new CustomEvent('vh:open', { detail: { slug } })), 1.05 * D);   // the piece lands: extras may sound it
  } else tl.fromTo('#maison', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .8 * D, ease: 'power3.out' }, .9 * D);
  tl.to(fClose, { scale: 1, opacity: 1, duration: .5 * D, ease: 'back.out(1.7)' }, 1.5 * D);
  tl.from($$('.sb', ctas), { yPercent: 110, opacity: 0, duration: .5 * D, stagger: .1 * D }, 1.5 * D);
  tl.add(() => { focusEl.focus({ preventScroll: true }); if (open) { open.ready = true; checkReveal(); } });
}
function focusOn(slug, { push = true, col = null } = {}) {
  const p = P[slug]; if (!p) return;
  col = col || (open && open.fromCol) || null;                 // a piece reached from a collection's page keeps that page behind it
  if (col && isGrid && colId) { if (open && !open.maison && open.mates.includes(slug)) { goSlide(open.mates.indexOf(slug)); return; } openPanel({ title: p.name, slug, push, col }); return; }
  if (isGrid) setGrid(false, { quick: true });
  const it = bySlug[slug] || bySlug[VARLEAD[slug]];   // a colour or size merged into its lead's card, or a Baobab piece (its own page), has no square of its own
  if (it?.classList.contains('out')) setFilter(null, { quick: true });
  if (open && !open.maison && open.mates.includes(slug)) { goSlide(open.mates.indexOf(slug)); return; }
  if (!it) { openPanel({ title: p.name, slug, push }); return; }   // nothing to fly from: the piece grows in place
  const r = it.getBoundingClientRect();         // an off-screen piece is brought into the field first
  if (r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) { sec.classList.remove('ease'); bringIntoView(it); sec.classList.add('ease'); }
  if (!it._shown) { it._shown = true; gsap.set(it._img, { scale: 1 }); }
  openPanel({ title: p.name, slug, push });
}
function makeCarDrag() {
  carDrag?.kill(); carDrag = null;
  if (phone()) return;
  const n = open.mates.length, h = slideH();
  carDrag = Draggable.create(car, { type: 'y', inertia: true, edgeResistance: .9, bounds: { minY: -(n - 1) * h, maxY: 0 },
    snap: v => -clamp(Math.round(-v / h), 0, n - 1) * h,
    onThrowComplete() { goSlide(Math.round(-this.y / h), { anim: false }); },
    onDrag: fadeSlides, onThrowUpdate: fadeSlides,
    onDragStart() { car.classList.add('dragging'); }, onDragEnd() { car.classList.remove('dragging'); } })[0];
}
function closeFocus(mode) {   // mode: undefined (visitor), 'history' (Back did it), 'swap' (another panel replaces it)
  if (!open) return;
  const o = open; open = null; focusTl?.kill(); carDrag?.kill(); carDrag = null;
  if (mode !== 'swap') body.classList.remove('ui-off');   // they may come back now: the close fades them in
  focusEl.inert = true; fClose.inert = true; focusEl.setAttribute('aria-hidden', 'true');
  if (!mode) { if (o.pushed) { ignorePop = true; history.back(); } else history.replaceState(null, '', baseHash()); }
  const src = o.src;
  const mv = o.fromCol ? gridPage : shift;
  landAll();
  mv.classList.remove('aside');   // the divider leaves before the field moves, so no line travels across the pieces
  if (mode === 'swap' || RM) {
    mv.classList.remove('fe'); gsap.set(mv, { '--fe': '0px' });
    gsap.set(mv, { xPercent: 0, ...(o.fromCol ? { autoAlpha: 1 } : {}) }); gsap.set(fIn, { clearProps: 'transform' }); gsap.set(fClose, { scale: 0, opacity: 0 });
    if (src) gsap.set(src._img, { opacity: 1, scale: 1 });
    gsap.set(brandEl, mode === 'swap' ? { x: 0, autoAlpha: 1 } : { clearProps: 'transform,opacity,visibility' });
    if (mode !== 'swap') { gsap.set(UI, { y: 0, opacity: 1, pointerEvents: 'auto' }); body.classList.remove('focus'); mv.classList.remove('aside'); hdrSync(true); if (!booting && !isGrid) drag.enable(); }
    return;
  }
  // the exact reverse of opening: the panel folds away, the field slides back the way it came, the piece flies home into its square
  const tileHome = o.fromCol && o.slug && $(`.pt[data-s="${o.slug}"] img`, gCol);
  const cur = o.mates?.length ? $$('.slide img', car)[carIdx] : null, home = o.fromCol ? (tileHome ? { _img: tileHome, focus: o2 => tileHome.closest('.pt').focus(o2) } : null) : o.slug && bySlug[o.slug];
  if (src && src._img !== home?._img) gsap.set(src._img, { opacity: 1, scale: 1 });          // the piece first opened goes back quietly if another one is showing
  const tl = gsap.timeline({ onComplete: () => {
    if (home) gsap.set(home._img, { opacity: 1, scale: 1 });
    if (cur) cur.style.visibility = '';
    if (!open) { gsap.set(brandEl, { clearProps: 'transform,opacity,visibility' }); body.classList.remove('focus'); mv.classList.remove('aside', 'fe'); hdrSync(true); if (o.fromCol) gsap.set(mv, { clearProps: 'transform,opacity,visibility' }); gsap.set(fIn, { clearProps: 'transform' }); gsap.set(car, { y: 0 }); if (!booting && !isGrid) drag.enable(); } } });
  tl.to(fClose, { scale: 0, opacity: 0, duration: .3, ease: 'power2.in' }, 0);
  tl.to($$('.sb', ctas), { yPercent: 110, opacity: 0, duration: .35, ease: 'power2.in', stagger: { each: .06, from: 'end' } }, 0);
  tl.to([marq, ctx, '#maison', fBand], { opacity: 0, duration: .3 }, 0);   // the band's paper folds with the panel, before the field slides back under it
  tl.to([fKicker, ...fInfo.children], { y: 18, opacity: 0, duration: .35, ease: 'power2.in', stagger: { each: .04, from: 'end' } }, 0);
  tl.to($$('.c', fTitle), { yPercent: 110, duration: .5, ease: 'power3.in', stagger: { each: .015, from: 'end' } }, 0);
  if (cur) tl.to($$('.slide img', car).filter(x => x !== cur), { scale: 0, duration: .3 }, 0);
  const T = .3;                                                                   // the move starts once the panel has folded
  mv.classList.add('fe'); tl.to(mv, { '--fe': fe(), duration: .3, ease: 'power2.out' }, 0);   // feathered while it travels home, hard again once it is
  tl.to(mv, { '--fe': '0px', duration: .3, ease: 'power2.in' }, T + .9);
  tl.to(mv, { xPercent: 0, ...(o.fromCol ? { autoAlpha: 1 } : {}), duration: 1.2, ease: 'expo.inOut' }, T);
  tl.to(brandEl, { x: 0, autoAlpha: 1, duration: 1.2, ease: 'expo.inOut' }, T);
  if (cur && home && !phone() && fIn.scrollTop < 40) {   // scrolled down to the details, the piece pops home instead                                                  // land where the square will be once the field is back
    const off = mv.getBoundingClientRect().left, a = objRect(home._img, o.slug), b = objRect(cur, o.slug);
    gsap.set(home._img, { opacity: 0, scale: 1 }); const fl = flyer(cur);
    tl.to(fl, { x: a.cx - off - b.cx, y: a.cy - b.cy, scale: a.m / b.m, duration: 1.2, ease: 'expo.inOut' }, T);
    tl.add(() => { gsap.set(home._img, { opacity: 1, scale: 1 }); land(fl, false); }, T + 1.2);   // the slide stays hidden until the sheet is gone
  } else if (cur) {
    tl.to(cur, { scale: 0, duration: .5, ease: 'power3.in' }, T);
    if (home) tl.fromTo(home._img, { scale: 0, opacity: 1 }, { scale: 1, duration: .6, ease: 'back.out(1.7)' }, T + .9);
  }
  tl.to(UI, { y: 0, opacity: 1, duration: .6, ease: 'cubic.out', pointerEvents: 'auto' }, T + 1.05);
  if (home && (!isGrid || o.fromCol) && mode !== 'history') tl.add(() => { quietFocus = true; home.focus({ preventScroll: true }); quietFocus = false; }, T + 1.2);
}
fClose.onclick = () => closeFocus();
shift.addEventListener('pointerdown', () => { if (open) closeFocus(); }, true);   // a press on the field closes, like a click outside
let eatClick = false;                                                              // the same on a collection's page moved aside, without opening the tile under the press
gridPage.addEventListener('pointerdown', e => { if (open?.fromCol) { eatClick = true; closeFocus(); } }, true);
gridPage.addEventListener('click', e => { if (eatClick) { eatClick = false; e.preventDefault(); e.stopPropagation(); } }, true);
focusEl.inert = true; fClose.inert = true;

function renderMaison() {
  const H = { 1: '10h30 – 20h30', 2: '10h30 – 20h30', 3: '10h30 – 20h30', 4: '10h30 – 20h30', 5: '10h30 – 12h30 · 13h30 – 20h30', 6: '10h30 – 20h30', 0: 'Fermé' };
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'], today = new Date().getDay();
  // one quiet column in the middle of the panel: the house first, then, further down, where and when, then who made the site
  $('#maison').innerHTML = `<div class="m-in"><p class="lede">Une adresse pour celles et ceux qui reçoivent. Porcelaine, cristal, linge brodé, bougies et objets de caractère, choisis un par un.</p>
    <div class="m-story"><p>Au showroom de l’avenue Youssef Ibn Tachfine, plus de trois mille pièces attendent d’être touchées, comparées, assemblées. L’équipe vous aide à composer un service, une table de fête ou un cadeau, et chaque pièce part emballée à la main.</p>
    <p>Les grandes maisons européennes y côtoient l’artisanat marocain, le zellige, la chebka, le laiton ciselé, pour une table à la fois d’ici et d’ailleurs.</p></div>
    <div class="m-info"><h4>Le showroom</h4><address>Avenue Youssef Ibn Tachfine<br>Résidence Chahbae C · Tanger<br><a href="tel:+212661507462">06 61 50 74 62</a></address>
    <ul>${[1, 2, 3, 4, 5, 6, 0].map(d => `<li class="${d === today ? 'today' : ''}"><span>${days[d]}</span><span>${H[d]}</span></li>`).join('')}</ul>
    <h4>Service</h4><p>Livraison à Tanger 20&nbsp;MAD, partout au Maroc 35&nbsp;MAD. Paiement à la livraison. Emballage cadeau offert, carte écrite à la main.</p></div>
    <a class="kc-by" href="https://kiwi-os.com/fr/boutique-en-ligne/" target="_blank" rel="noopener" aria-label="Propulsé par Kiwi Commerce"><span>Propulsé par</span><i class="kc" aria-hidden="true"></i></a></div>`;

}

/* ───────── grid view: a page of collection cards, each a row of its pieces ───────── */
const gGrid = $('#gGrid');
// a collection card opens on its strongest pieces (c.lead, chosen by eye), then the rest in catalogue order
const leadOrder = c => { const ps = CARD.filter(p => p.col === c.id), l = [...new Set((c.lead || []).map(s => VARLEAD[s] || s))]; return [...l.map(s => P[s]).filter(p => p && ps.includes(p)), ...ps.filter(p => !l.includes(p.slug))]; };
gGrid.innerHTML = COLS.map(c => { const ps = leadOrder(c);
  return `<div class="g-item"><div class="card" data-col="${c.id}" role="group" aria-label="${c.name}"><div class="track">${ps.map((p, i) => `<div class="sl" data-s="${p.slug}"><img alt="${p.name}" ${i < 2 ? 'src' : 'data-src'}="${F[p.slug].src}" draggable="false"></div>`).join('')}</div>
    <button class="go" data-col="${c.id}"><span class="t" data-label="voir"></span><span class="ic" aria-hidden="true">→</span></button><span class="bar5"><i></i></span><span class="more">Glissez pour voir</span></div>
    <div class="g-info"><b>${c.name}</b><span>${ps.length} pièces</span></div></div>`; }).join('');
{ const last = COLS[COLS.length - 1];   // a lone last card gets the rest of its row as a note
  if (COLS.length % 3 === 1 && last.note) gGrid.insertAdjacentHTML('beforeend', `<aside class="g-note"><p class="k">${last.universe}</p><h2>${last.name}</h2><p>${last.note}</p><a class="lk" href="${U.href('c', last.id)}">voir les ${SHOWN.filter(p => p.col === last.id).length} pièces <span aria-hidden="true">→</span></a></aside>`); }
{   // the grid ends on Baobab: a lit shelf of its candles, then the brand, and the way to its page
  const SHELF = [['baobab-r1-3', 104], ['baobab-l1-4', 62], ['baobab-m2-6', 92], ['baobab-m3-4', 60], ['baobab-r2-7', 90], ['baobab-m2-1', 100]]
    .filter(([s]) => P[s] && !P[s].hide);
  gGrid.insertAdjacentHTML('beforeend', `<a class="g-baobab" href="${U.href('baobab')}"><span class="gb-st" aria-hidden="true">${SHELF.map(([s, h], i) => `<img src="${P[s].img.src}" alt="" loading="lazy" draggable="false" style="--h:${h};--i:${i}">`).join('')}</span><span class="gb-tx"><span class="k">Distributeur exclusif · Nord du Maroc</span><b>Baobab</b><span class="gb-c">Collection</span><span class="gb-l">Bougies et diffuseurs de la maison bruxelloise, présentés comme sur le mur du showroom.</span><span class="lk">découvrir la collection <span aria-hidden="true">→</span></span></span></a>`);
}
$('.g-baobab', gGrid).onclick = e => { e.preventDefault(); window.VHopen?.('baobab'); };
{ const n = COLS.length, W = ['', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze', 'Treize', 'Quatorze', 'Quinze', 'Seize', 'Dix-sept', 'Dix-huit', 'Dix-neuf', 'Vingt'];
  const nc = $('.g-nc'); if (nc) nc.textContent = W[n] || String(n); }   // the count in the boutique's opening line follows the data
rollAll(gGrid);
$$('.card', gGrid).forEach(c => { const wake = () => $$('img[data-src]', c).forEach(i => { i.src = i.dataset.src; delete i.dataset.src; });
  ['pointerenter', 'pointerdown', 'focusin'].forEach(ev => c.addEventListener(ev, wake, { once: true, passive: true })); });   // a card's other pictures load once it is touched
$$('.card .sl img', gGrid).forEach(im => place(im, im.parentElement.dataset.s, .6));
$$('.g-h .ln', $('#gridPage')).forEach(l => { l.innerHTML = `<span>${l.textContent}</span>`; });
const cards = $$('.card', gGrid).map(card => {
  const track = $('.track', card), n = track.children.length, bar = $('.bar5', card), thumb = $('i', bar);
  thumb.style.width = (100 / n) + '%';
  let idx = 0, startX = 0, hide;
  const w = () => card.clientWidth;
  const moveThumb = x => thumb.style.left = (clamp(-x / ((n - 1) * w()), 0, 1) * (100 - 100 / n)) + '%';
  const d = Draggable.create(track, { type: 'x', inertia: true, edgeResistance: .9, dragClickables: true, minimumMovement: 6, bounds: { minX: -(n - 1) * w(), maxX: 0 },
    onPress() { startX = this.x; },
    onDragStart() { clearTimeout(hide); bar.style.opacity = 1; card.style.cursor = 'grabbing'; hideCursor(); },
    onDrag() { moveThumb(this.x); }, onThrowUpdate() { moveThumb(this.x); },
    onThrowComplete() { hide = setTimeout(() => bar.style.opacity = 0, 2000); },
    onDragEnd() { card.style.cursor = ''; },
    snap(v) { if (v < startX - 20 && idx < n - 1) idx++; else if (v > startX + 20 && idx > 0) idx--; return -idx * w(); },   // one piece per gesture
    onClick(e) { if (e.target.closest('.go')) return; openFromCard(card); } })[0];
  return { card, track, d, n, get idx() { return idx; }, fit() { d.applyBounds({ minX: -(n - 1) * w(), maxX: 0 }); gsap.set(track, { x: -idx * w() }); d.update(); } };
});
// a card is a collection: clicking it (or « voir ») opens that collection, its pieces alone on the field; Back returns to the grid
function openFromCard(card) { openCollection(card.dataset.col); }
function openCollection(id) { hideCursor(); if (!U.is(U.href('c', id))) history.pushState({ col: 1 }, '', U.href('c', id)); holdHash = true; try { if (filter) setFilter(null, { quick: true }); if (!isGrid) setGrid(true, { quick: true }); } finally { holdHash = false; } showCol(id); }
/* ───────── a collection's page: its name, then every piece in a grid, best first; a piece opens its sheet ───────── */
let colId = null;
const gCol = $('#gCol');
const gio2 = new IntersectionObserver(es => es.forEach(x => { if (!x.isIntersecting || x.target._in) return; x.target._in = true; gio2.unobserve(x.target);
  if (RM) return; gsap.fromTo(x.target, { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: .9, ease: 'power3.out', delay: (x.target._k % 4) * .07 }); }), { threshold: .08 });
function showCol(id, { y = 0, enter = true } = {}) {
  const c = C[id]; if (!c) return;
  colId = id; const ps = leadOrder(c);
  gCol.innerHTML = `<a class="g-back" href="${U.href('boutique')}"><span aria-hidden="true">←</span> Toutes les collections</a>
    <i class="g-pin" aria-hidden="true"></i><header class="g-ch"><h1 class="g-h"><span class="ln"><span>${c.name}</span></span></h1><p class="g-n">${ps.length} pièces</p></header>
    ${c.note ? `<p class="g-p">${c.note}</p>` : '<div class="g-sp"></div>'}${brandChips(ps)}
    <div class="pgrid">${ps.map(p => `<a class="pt" href="${U.href('p', p.slug)}" data-s="${p.slug}" data-b="${p.brand || ''}"><span class="ph"><img alt="" src="${F[p.slug].src}" loading="lazy" draggable="false">${(p.views || []).filter(v => F[v.tag]).slice(0, 1).map(v => `<img class="v2" alt="" src="${F[v.tag].src}" data-v="${v.tag}" loading="lazy" draggable="false">`).join('')}</span><span class="pi"><span class="nm">${p.name}</span><span class="pr">${money(p.price)}</span>${VARLEAD[p.slug] ? `<span class="vc">${varCount(p)} ${varWord(p)}</span>` : ''}</span></a>`).join('')}</div>`;
  $$('.pt img', gCol).forEach(im => place(im, im.dataset.v || im.closest('.pt').dataset.s, .66));   // a piece with another view shows it on hover
  $$('.pt', gCol).forEach((a, k) => { a._k = k; a.onclick = e => { e.preventDefault(); openFromCol(a.dataset.s); };
    if (enter && !RM) { gsap.set(a, { opacity: 0 }); gio2.observe(a); } });
  $('.g-back', gCol).onclick = e => { e.preventDefault(); hideCol(); syncHash(); scrollTo(0, 0); };
  $$('.g-brands [data-b]', gCol).forEach(b => b.onclick = () => {   // the only sub-filter the shop keeps: its brands
    const on = b.getAttribute('aria-pressed') !== 'true' && b.dataset.b ? b.dataset.b : '';
    $$('.g-brands [data-b]', gCol).forEach(x => x.setAttribute('aria-pressed', x.dataset.b === on));
    $$('.pt', gCol).forEach(a => { a.hidden = !!on && a.dataset.b !== on; });
    $('.g-n', gCol).textContent = (on ? $$('.pt', gCol).filter(a => !a.hidden).length : ps.length) + ' pièces';
  });
  body.classList.add('cpage'); $('#gridPage').setAttribute('aria-hidden', 'false'); scrollTo(0, y); syncHash(); titleSync(); hdrSync(true);
  if (enter && !RM) { gsap.from($('.g-ch .ln>span', gCol), { yPercent: 110, duration: 1, ease: 'power4.out' }); gsap.from($$('.g-back, .g-n, .g-p', gCol), { opacity: 0, y: 14, duration: .8, delay: .25, ease: 'power3.out', stagger: .08 }); }
}
function brandChips(ps) {   // a collection that carries brands lists them; the house's own pieces stay under « tout »
  const n = b => ps.filter(p => p.brand === b).length;
  const bs = [...new Set(ps.map(p => p.brand).filter(Boolean))].sort((a, b) => n(b) - n(a));
  return bs.length ? `<div class="g-brands" role="group" aria-label="Marques"><button class="pill light" data-b="" aria-pressed="true">tout</button>${bs.map(b => `<button class="pill light" data-b="${b}" aria-pressed="false">${b} <b>${n(b)}</b></button>`).join('')}</div>` : '';
}
function hideCol() { if (!colId) return; colId = null; hdrSync(); body.classList.remove('cpage'); $$('.pt', gCol).forEach(a => gio2.unobserve(a)); gCol.textContent = ''; titleSync(); }
/* on the boutique and on a collection's page the header steps away once you scroll; the title stays pinned at the top and shrinks, the cards slide under it */
let hdrOff = false;
const navEl = $('#nav'), vbEl = $('#viewBtn');
function hdrSync(force) {
  const off = !!(isGrid && !open && scrollY > 40);
  if (off === hdrOff && !force) return; hdrOff = off;
  const v = { autoAlpha: off ? 0 : 1, y: off ? -28 : 0, duration: RM ? 0 : .55, ease: 'power3.out', overwrite: 'auto' };
  gsap.to(navEl, v); if (!open) gsap.to(vbEl, v);
}
function titleSync() {
  if (!isGrid) return;
  const h = colId ? $('.g-ch', gCol) : $('#gHead'), pin = colId ? $('.g-pin', gCol) : $('#gPin'); if (!h || !pin) return;
  const start = pin.getBoundingClientRect().top + scrollY, p = Math.min(1, Math.max(0, (scrollY - start) / 240));   // the pin marks where the title would sit unstuck
  const shrink = colId ? (phone() ? .3 : .52) : (phone() ? .35 : .6);   // the boutique's title runs on two lines: it gets smaller, so the pinned band stays about as tall as a collection's
  h.style.setProperty('--k', (1 - shrink * p).toFixed(3)); h.classList.toggle('stuck', p > 0);
}
let colRaf = 0;
addEventListener('scroll', () => { if (!isGrid || colRaf) return; colRaf = requestAnimationFrame(() => { colRaf = 0; hdrSync(); titleSync(); }); }, { passive: true });
function openFromCol(slug) { hideCursor(); focusOn(slug, { col: colId }); }

$$('.card .go', gGrid).forEach(b => b.onclick = e => { e.stopPropagation(); openFromCard(b.closest('.card')); });
const gio = new IntersectionObserver(es => es.forEach(x => { if (!x.isIntersecting || x.target._in) return; x.target._in = true;
  gsap.to($$('.sl img', x.target), { scale: 1, duration: .8 * D, ease: 'back.out(1.7)', stagger: .1 * D, delay: .1 * D });
  gsap.to(x.target, { borderColor: 'rgba(150,146,136,.9)', duration: 1 * D, delay: .5 * D }); }), { threshold: .15 });
function setGrid(on, { quick = false } = {}) {
  if (on === isGrid) return;
  if (on && filter) setFilter(null, { quick: true });   // the grid shows every collection: a collection left open would make its own card a no-op
  isGrid = on; closeGroups(); hideCursor(); const vb = $('#viewBtn'); vb.disabled = true;
  const done = () => { vb.disabled = false; updateViewBtn(); syncHash(); };
  if (on) {
    if (open) closeFocus('swap');
    drag.disable(); unswell(); gsap.killTweensOf(sec);
    const go = () => {
      items.forEach(e => e._shown = false); gsap.set(items.map(e => e._img), { scale: 0 });
      body.classList.add('grid'); $('#gridPage').setAttribute('aria-hidden', 'false'); scrollTo(0, 0); titleSync(); hdrSync(true);
      gsap.set([$('#filterGrp'), $('#zoom')], { autoAlpha: 0 });
      cards.forEach(c => c.fit());
      if (quick || RM) { cards.forEach(({ card }) => { card._in = true; card.style.borderColor = 'rgba(150,146,136,.9)'; }); gsap.set($$('.sl img', gGrid), { scale: 1 }); done(); return; }
      gsap.from($$('.g-h .ln>span'), { yPercent: 110, duration: 1, ease: 'power4.out', stagger: .12 });
      gsap.from('.g-p', { opacity: 0, y: 16, duration: .8, delay: .3, ease: 'power3.out' });
      cards.forEach(({ card }) => { if (!card._in) gio.observe(card); });
      setTimeout(done, 900);
    };
    if (quick || RM) go(); else gsap.to(visible().map(e => e._img), { scale: 0, duration: .45, ease: 'power2.in', stagger: { amount: .4, from: 'random' }, onComplete: go });
  } else {
    const back = () => {
      hideCol();
      body.classList.remove('grid'); $('#gridPage').setAttribute('aria-hidden', 'true'); scrollTo(0, 0); hdrSync(true);
      gsap.set([$('#filterGrp'), $('#zoom')], { autoAlpha: 1 });
      setBounds(); drag.enable();
      if (quick || RM) { live().forEach(e => e._shown = true); gsap.set(items.map(e => e._img), { scale: 1 }); }
      // otherwise the ticker pops the pieces back in as the field reappears
      done();
    };
    if (quick || RM) back(); else gsap.to('#gridPage', { opacity: 0, duration: .35, onComplete: () => { gsap.set('#gridPage', { opacity: 1 }); back(); } });
  }
}
function updateViewBtn() {
  const vb = $('#viewBtn'), t = $('.t', vb); roll(t, isGrid ? 'vue libre' : 'vue grille');
  $('i', vb).className = isGrid ? 'dots free' : 'dots'; vb.setAttribute('aria-pressed', isGrid);
}
$('#viewBtn').onclick = () => { if (isGrid && colId) { const id = colId; setGrid(false); setFilter(id); } else setGrid(!isGrid); };   // from a collection's page, the free view keeps to that collection

/* ───────── filter: the field re-flows with Flip ───────── */
const fp = $('#filterPills');
fp.innerHTML = `<button class="pill light x" data-close aria-label="Fermer les filtres"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></button>
  <button class="pill light" data-f="" aria-pressed="true">tout <b>+</b></button>` + COLS.map(c => `<button class="pill light" data-f="${c.id}" aria-pressed="false">${c.name.toLowerCase()} <b>+</b></button>`).join('');
$$('[data-f]', fp).forEach(b => b.onclick = () => setFilter(b.dataset.f || null));
function setFilter(id, { quick = false } = {}) {
  if (id === filter) return;
  if (isGrid) setGrid(false, { quick: true });
  unswell(); gsap.killTweensOf(sec);
  const state = !quick && !RM ? Flip.getState(live()) : null;
  filter = id;
  items.forEach(e => { const out = !!id && e._p.col !== id; e.classList.toggle('out', out); e.inert = out; });
  columns(); setBounds();
  const c = centre(); sec.classList.remove('ease'); gsap.set(sec, { x: clamp(c.x, B.minX, B.maxX), y: clamp(c.y, B.minY, B.maxY) }); drag.update();
  live().forEach(e => { if (!e._shown) { e._shown = true; gsap.set(e._img, { scale: 1 }); } });
  if (state) Flip.from(state, { duration: .8, ease: 'cubic.inOut', stagger: .02, absolute: true, onEnter: els => gsap.fromTo(els, { scale: 0 }, { scale: 1, duration: .6, ease: 'back.out(1.7)', delay: .3 }), onComplete: () => sec.classList.add('ease') });
  else sec.classList.add('ease');
  $$('[data-f]', fp).forEach(b => b.setAttribute('aria-pressed', (b.dataset.f || null) === id));
  roll($('#filterBtn .t'), id ? C[id].name.toLowerCase() : 'filtrer');
  syncHash();
}

/* bottom bar: menu and filter open in place, one at a time; pills pop in */
const groups = { menu: $('#menuGrp'), filter: $('#filterGrp') };
function openGroup(n) {
  $('#bar').classList.toggle('has-open', !!n);
  Object.entries(groups).forEach(([k, g]) => { const on = k === n; g.classList.toggle('open', on); $('.pills', g).inert = !on; $('.sb', g).setAttribute('aria-expanded', on); });
  if (n && !RM) gsap.from($$('.pill', groups[n]), { y: 14, opacity: 0, duration: .45, ease: 'back.out(2)', stagger: .04 });
  if (n) setTimeout(() => $('.pill:not(.x)', groups[n])?.focus({ preventScroll: true }), 30);
}
function closeGroups() { if ($('#bar').classList.contains('has-open')) openGroup(null); }
$('#menuBtn').onclick = () => openGroup('menu');
$('#filterBtn').onclick = () => openGroup('filter');
$$('[data-close]').forEach(b => b.onclick = closeGroups);
$('[data-go="grid"]').onclick = () => { closeGroups(); if (open) closeFocus(); setFilter(null, { quick: true }); if (colId) { hideCol(); syncHash(); scrollTo(0, 0); } setGrid(true); };
$('[data-go="maison"]').addEventListener('click', e => { e.preventDefault(); closeGroups(); if (isGrid) setGrid(false, { quick: true }); openPanel({ title: 'La maison', maison: true }); });
openGroup(null);

/* ───────── routing ───────── */
let ignorePop = false;
function baseHash() { return colId ? U.href('c', colId) : filter ? U.href('f', filter) : isGrid ? U.href('boutique') : U.href(); }
let holdHash = false;
function syncHash() { if (!open && !holdHash) history.replaceState(null, '', baseHash()); }
function parse() {
  const m = U.parts();
  if (m[0] === 'p' && P[m[1]]) return { focus: m[1] };
  if (m[0] === 'c' && C[m[1]]) return { col: m[1] };
  if (m[0] === 'f' && C[m[1]]) return { filter: m[1] };
  if (m[0] === 'boutique') return { grid: true };
  if (m[0] === 'maison') return { maison: true };
  return {};
}
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; return; }
  const r = parse();
  if (r.focus) { if (!open || open.slug !== r.focus) focusOn(r.focus, { push: false }); return; }
  if (r.maison) { if (!open || !open.maison) openPanel({ title: 'La maison', maison: true, push: false }); return; }
  if (open) closeFocus('history');
  if (r.col) { holdHash = true; try { if (filter) setFilter(null, { quick: true }); if (!isGrid) setGrid(true, { quick: true }); } finally { holdHash = false; } if (colId !== r.col) showCol(r.col); else syncHash(); return; }   // the address stays on the collection while the field is put away
  if (colId) { hideCol(); scrollTo(0, 0); if (r.grid) return; }
  if ((r.filter || null) !== filter) setFilter(r.filter || null, { quick: !!r.grid });
  if (!r.filter && !!r.grid !== isGrid) setGrid(!!r.grid);
});
$('.brand').addEventListener('click', e => { e.preventDefault(); if (open) closeFocus(); setFilter(null, { quick: true }); setGrid(false); hideCol(); });

/* ───────── selection (cart) ───────── */
let cart = [];
try { const m = {}; for (const l of JSON.parse(localStorage.getItem('vh2cart') || '[]')) { const q = Math.floor(+l?.q); if (l && P[l.slug] && q > 0) m[l.slug] = Math.min(99, (m[l.slug] || 0) + q); } cart = Object.entries(m).map(([slug, q]) => ({ slug, q })); } catch (e) { cart = []; }
const saveCart = () => { try { localStorage.setItem('vh2cart', JSON.stringify(cart)); } catch (e) { } };
function addToCart(slug, q) { const l = cart.find(x => x.slug === slug); if (l) l.q = Math.min(99, l.q + q); else cart.push({ slug, q }); saveCart(); renderCart(); toast(`${P[slug].name} · ajouté à votre sélection`); dispatchEvent(new CustomEvent('vh:add', { detail: { slug, q } })); }
function renderCart() {   // two steps in one drawer: the pieces, then where to deliver (cash on delivery); a third says it went through
  $('#bagCount').textContent = cart.reduce((a, l) => a + l.q, 0);
  const cb = $('#cartBody'), foot = $('#cartFoot'), cart_ = $('#cart');
  $('.cart-head h3', cart_).textContent = step === 'form' ? 'Livraison' : step === 'done' ? (lastOrder?.sent ? 'Merci' : 'Votre commande') : 'Votre sélection';
  cart_.dataset.step = step;
  if (step === 'done') return renderDone(cb, foot);
  if (!cart.length) { step = 'list'; cart_.dataset.step = 'list'; $('.cart-head h3', cart_).textContent = 'Votre sélection'; cb.innerHTML = `<div class="empty"><p>Votre sélection est vide.</p><span>Commencez par une table du showroom, ou laissez-vous guider pour un cadeau.</span>
      <div class="em-bt"><button class="sb dark" data-to="table"><span class="t" data-label="dresser une table"></span><span class="ic" aria-hidden="true">→</span></button><button class="sb light" data-to="cadeau"><span class="t" data-label="idées cadeaux"></span><span class="ic" aria-hidden="true">→</span></button></div></div>`;
    foot.innerHTML = ''; rollAll(cb);
    $$('[data-to]', cb).forEach(b => b.onclick = () => { toggleCart(false); if (open) closeFocus(); setTimeout(() => window.VHopen?.(b.dataset.to), 320); });
    return; }
  const sub = cart.reduce((a, l) => a + (P[l.slug].price || 0) * l.q, 0), ask = cart.some(l => P[l.slug].price == null), ship = shipOf(), n = cart.reduce((a, l) => a + l.q, 0);
  const totals = `<div class="tot"><span>Sous-total · ${n} pièce${n > 1 ? 's' : ''}</span><span>${money(sub)}${ask ? ' + sur demande' : ''}</span></div><div class="tot"><span>Livraison${step === 'form' ? ' · ' + (zoneOf() === 'tanger' ? 'Tanger' : 'Maroc') : ''}</span><span>${money(ship)}</span></div>
    <div class="tot big"><span>Total</span><span>${ask ? (sub ? money(sub + ship) + ' + sur demande' : 'Confirmé par téléphone') : money(sub + ship)}</span></div>`;
  if (step === 'form') {
    const d = details;
    cb.innerHTML = `<form class="cod" id="codForm" novalidate>
      <p class="cod-k">Paiement à la livraison · rien à régler en ligne</p>
      <label class="fld"><span>Nom et prénom</span><input name="name" autocomplete="name" required value="${esc(d.name)}"></label>
      <label class="fld"><span>Téléphone</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="06 00 00 00 00" required value="${esc(d.phone)}"></label>
      <label class="fld"><span>Ville</span><input name="city" autocomplete="address-level2" list="codCities" required value="${esc(d.city)}"><datalist id="codCities">${CITIES.map(c => `<option value="${c}">`).join('')}</datalist></label>
      <label class="fld"><span>Adresse</span><textarea name="address" rows="2" autocomplete="street-address" placeholder="Rue, numéro, quartier, étage" required>${esc(d.address)}</textarea></label>
      <label class="fld"><span>Note pour la livraison <i>facultatif</i></span><textarea name="note" rows="2" placeholder="Un repère, un créneau, un mot pour la carte cadeau">${esc(d.note)}</textarea></label>
      <div class="cod-sum">${cart.map(l => `<span><b>${l.q} ×</b> ${P[l.slug].name}</span>`).join('')}</div>
    </form>`;
    foot.innerHTML = `${totals}<button class="sb dark" id="orderBtn" type="submit" form="codForm"><span class="t" data-label="${ORDER_URL ? 'confirmer la commande' : 'confirmer sur whatsapp'}"></span><span class="ic" aria-hidden="true">→</span></button>
      ${ORDER_URL ? '' : '<p class="cod-note">Votre commande part au showroom par WhatsApp, déjà écrite : il ne reste qu’à l’envoyer.</p>'}
      <button class="cod-back" id="codBack" type="button">← revenir à la sélection</button>`;
    rollAll(foot);
    const f = $('#codForm');
    f.oninput = () => { const fd = new FormData(f); for (const k of FIELDS) details[k] = String(fd.get(k) || ''); saveDetails(); f.querySelectorAll('.bad').forEach(x => { if (valid(x.querySelector('input,textarea'))) x.classList.remove('bad'); }); const z = zoneOf(); if (z !== f._z) { f._z = z; $$('.tot', foot).forEach(x => x.remove()); foot.insertAdjacentHTML('afterbegin', totalsOnly()); } };
    f._z = zoneOf();
    f.onsubmit = e => { e.preventDefault(); submitOrder(f); };
    $('#codBack').onclick = () => { step = 'list'; renderCart(); };
    return;
  }
  const al = companions();
  cb.innerHTML = cart.map(l => { const p = P[l.slug], one = p.price == null ? null : p.price;
      return `<div class="line" data-s="${l.slug}"><button type="button" class="ln-im" data-open="${l.slug}" aria-label="Voir ${esc(p.name)}"><img src="${F[l.slug].src}" alt=""></button>
        <div class="ln-tx"><button type="button" class="ln-nm" data-open="${l.slug}">${p.name}</button><small>${p.sub}</small>
          <div class="ln-ac"><div class="q" role="group" aria-label="Quantité de ${esc(p.name)}"><button type="button" data-s="${l.slug}" data-d="-1" aria-label="Un de moins"${l.q <= 1 ? ' disabled' : ''}>−</button><span aria-live="polite">${l.q}</span><button type="button" data-s="${l.slug}" data-d="1" aria-label="Un de plus"${l.q >= 99 ? ' disabled' : ''}>+</button></div>
          <button type="button" class="ln-rm" data-rm="${l.slug}">Retirer</button></div></div>
        <div class="ln-pr"><span>${money(one == null ? null : one * l.q)}</span>${l.q > 1 && one != null ? `<small>${money(one)} l’unité</small>` : ''}</div></div>`; }).join('')
    + (al.length ? `<div class="also"><p class="k">Pour l’accompagner</p><div class="also-l">${al.map(s => `<button type="button" class="al" data-s="${s}" aria-label="Ajouter ${P[s].name}"><span class="th"><img alt="" src="${F[s].src}"></span><span class="nm">${P[s].name}</span><span class="pr">${money(P[s].price)}</span><span class="pl" aria-hidden="true">+</span></button>`).join('')}</div></div>` : '');
  $$('.also .th img', cb).forEach(im => place(im, im.closest('.al').dataset.s, .78));
  $$('.also .al', cb).forEach(b => b.onclick = () => addToCart(b.dataset.s, 1));
  foot.innerHTML = `${totals}<button class="sb dark" id="orderBtn"><span class="t" data-label="commander · paiement à la livraison"></span><span class="ic" aria-hidden="true">→</span></button>
    <p class="cod-note">Livraison à Tanger 20 MAD, partout au Maroc 35 MAD · emballage cadeau offert</p>
    <button class="cod-back" id="cartGo" type="button">continuer la visite</button>`;
  rollAll(foot);
  $('#cartGo').onclick = () => toggleCart(false);
  $$('[data-d]', cb).forEach(b => b.onclick = () => { const l = cart.find(x => x.slug === b.dataset.s); if (!l) return; l.q = clamp(l.q + +b.dataset.d, 1, 99); saveCart(); renderCart(); $(`.line[data-s="${l.slug}"] [data-d="${b.dataset.d}"]`, cb)?.focus({ preventScroll: true }); });
  $$('[data-rm]', cb).forEach(b => b.onclick = () => {   // the line folds away, then the selection is drawn again without it
    const s = b.dataset.rm, ln = b.closest('.line'), go = () => { cart = cart.filter(x => x.slug !== s); saveCart(); renderCart(); };
    if (RM) return go();
    ln.style.overflow = 'hidden'; gsap.to(ln, { height: 0, paddingTop: 0, paddingBottom: 0, opacity: 0, x: 24, duration: .38, ease: 'power2.in', onComplete: go });
  });
  $$('[data-open]', cb).forEach(b => b.onclick = () => {   // the piece opens in its own panel: the selection steps aside for it
    const s = b.dataset.open; toggleCart(false, true);
    if (body.classList.contains('ov-open') && window.VHcloseOverlay) { window.VHcloseOverlay(); setTimeout(() => focusOn(s), RM ? 0 : 700); }
    else setTimeout(() => focusOn(s), RM ? 0 : 200);
  });
  $('#orderBtn').onclick = () => { step = 'form'; renderCart(); setTimeout(() => $('#codForm [name=name]')?.focus({ preventScroll: true }), 80); };
}
/* what goes with the selection: the other pieces of a table the showroom dressed with one of them, then the pieces made to go
   with them (a family « with »), priced ones first; never another colour of a piece already chosen, never what is already in */
function companions() {
  const inCart = new Set(cart.map(l => l.slug)), score = new Map();
  const buyable = s => P[s]?.set && P[P[s].set] ? P[s].set : s;
  const bump = (s, w) => { s = buyable(s); if (!P[s] || !F[s] || inCart.has(s)) return; score.set(s, (score.get(s) || 0) + w); };
  for (const { slug } of cart) {
    const p = P[slug];
    (window.VHtables || []).filter(t => t.picks.includes(slug) || t.picks.some(x => P[x]?.set === slug)).forEach(t => t.picks.forEach(x => bump(x, 3)));
    if (famKind(p) === 'with') FAM[p.fam].forEach(x => bump(x, 2));
  }
  for (const { slug } of cart) if (famKind(P[slug]) === 'var') FAM[P[slug].fam].forEach(x => score.delete(x));
  return [...score].map(([s, w]) => [s, w + (P[s].price != null ? .5 : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s]) => s);
}
/* cash on delivery: the customer's details stay on their device for next time; the order goes to ORDER_URL once the shop's
   dashboard is connected (planned with the price list). Until then nothing leaves the browser and the last step says so. */
const ORDER_URL = '';
const FIELDS = ['name', 'phone', 'city', 'address', 'note'];
const CITIES = ['Tanger', 'Tétouan', 'Martil', 'M’diq', 'Fnideq', 'Asilah', 'Larache', 'Ksar El Kébir', 'Chefchaouen', 'Al Hoceïma', 'Nador', 'Oujda', 'Fès', 'Meknès', 'Rabat', 'Salé', 'Témara', 'Kénitra', 'Casablanca', 'Mohammédia', 'El Jadida', 'Settat', 'Marrakech', 'Agadir', 'Essaouira', 'Safi', 'Béni Mellal', 'Ifrane', 'Ouarzazate', 'Laâyoune', 'Dakhla'];
let step = 'list', lastOrder = null, details = {};
try { details = JSON.parse(localStorage.getItem('vh2details') || '{}') || {}; } catch (e) { details = {}; }
FIELDS.forEach(k => { if (typeof details[k] !== 'string') details[k] = ''; });
const saveDetails = () => { try { localStorage.setItem('vh2details', JSON.stringify({ ...details, note: '' })); } catch (e) { } };
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const zoneOf = () => { const c = fold(details.city); return !c || c === 'tanger' || c === 'tangier' || c === 'tanja' ? 'tanger' : 'maroc'; };
const shipOf = () => zoneOf() === 'tanger' ? 20 : 35;
function totalsOnly() { const sub = cart.reduce((a, l) => a + (P[l.slug].price || 0) * l.q, 0), ask = cart.some(l => P[l.slug].price == null), ship = shipOf(), n = cart.reduce((a, l) => a + l.q, 0);
  return `<div class="tot"><span>Sous-total · ${n} pièce${n > 1 ? 's' : ''}</span><span>${money(sub)}${ask ? ' + sur demande' : ''}</span></div><div class="tot"><span>Livraison · ${zoneOf() === 'tanger' ? 'Tanger' : 'Maroc'}</span><span>${money(ship)}</span></div>
    <div class="tot big"><span>Total</span><span>${ask ? (sub ? money(sub + ship) + ' + sur demande' : 'Confirmé par téléphone') : money(sub + ship)}</span></div>`; }
const phoneOk = v => { const d = String(v).replace(/[^\d+]/g, '').replace(/^\+?212/, '0').replace(/^00212/, '0'); return /^0[5-7]\d{8}$/.test(d); };
function valid(el) { const v = el.value.trim(); if (el.name === 'note') return true; if (el.name === 'phone') return phoneOk(v); return v.length >= (el.name === 'address' ? 6 : 2); }
function submitOrder(f) {
  const bad = $$('input,textarea', f).filter(el => !valid(el));
  $$('.fld', f).forEach(x => x.classList.toggle('bad', bad.includes(x.querySelector('input,textarea'))));
  if (bad.length) { bad[0].focus(); toast(bad[0].name === 'phone' ? 'Un numéro marocain à 10 chiffres, s’il vous plaît' : 'Il manque une information pour la livraison'); return; }
  const sub = cart.reduce((a, l) => a + (P[l.slug].price || 0) * l.q, 0);
  const order = { ref: 'VH-' + Date.now().toString(36).toUpperCase().slice(-6), at: new Date().toISOString(), customer: Object.fromEntries(FIELDS.map(k => [k, details[k].trim()])), zone: zoneOf(), shipping: shipOf(),
    lines: cart.map(l => ({ slug: l.slug, name: P[l.slug].name, ref: P[l.slug].ref || null, q: l.q, price: P[l.slug].price })), subtotal: sub, askPrice: cart.some(l => P[l.slug].price == null) };
  const finish = sent => { lastOrder = { ...order, sent }; if (sent) { cart = []; saveCart(); } step = 'done'; renderCart(); dispatchEvent(new CustomEvent('vh:order', { detail: lastOrder })); };
  if (!ORDER_URL) {   // the message opens in WhatsApp; the selection stays until the visitor comes back to it
    const wa = waTo(orderText(order)); window.open(wa, '_blank', 'noopener');
    lastOrder = { ...order, sent: false, wa }; step = 'done'; renderCart(); dispatchEvent(new CustomEvent('vh:order', { detail: lastOrder })); return;
  }
  const btn = $('#orderBtn'); btn.disabled = true; btn.classList.add('busy');
  fetch(ORDER_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) })
    .then(r => { if (!r.ok) throw new Error(r.status); finish(true); })
    .catch(() => { btn.disabled = false; btn.classList.remove('busy'); toast('La commande n’est pas partie. Réessayez, ou appelez le 06 61 50 74 62.'); });
}
function orderText(o) {
  const c = o.customer, tot = o.askPrice ? (o.subtotal ? `${money(o.subtotal + o.shipping)} + prix sur demande` : 'à confirmer') : money(o.subtotal + o.shipping);
  return [`Bonjour Vogue Home, je souhaite commander, paiement à la livraison (réf. ${o.ref}) :`,
    ...o.lines.map(l => `· ${l.q} × ${l.name}${l.ref ? ` (réf. ${l.ref})` : ''} : ${l.price == null ? 'prix sur demande' : money(l.price * l.q)}`),
    '', `Livraison ${o.zone === 'tanger' ? 'Tanger' : 'Maroc'} : ${money(o.shipping)}`, `Total : ${tot}`,
    '', `Nom : ${c.name}`, `Téléphone : ${c.phone}`, `Ville : ${c.city}`, `Adresse : ${c.address}`, ...(c.note ? [`Note : ${c.note}`] : [])].join('\n');
}
function renderDone(cb, foot) {
  const o = lastOrder;
  if (o?.wa) {
    cb.innerHTML = `<div class="cod-done"><p class="cod-k">Commande ${o.ref}</p><h4>Il reste un geste, ${esc(o.customer.name.split(' ')[0])}.</h4><p>Votre commande s’est ouverte dans WhatsApp, déjà écrite. Appuyez sur envoyer : le showroom vous appelle au ${esc(o.customer.phone)} pour confirmer la livraison à ${esc(o.customer.city)}. Vous réglez à la livraison, en espèces.</p></div>`;
    foot.innerHTML = `<a class="sb dark" href="${o.wa}" target="_blank" rel="noopener"><span class="t" data-label="ouvrir whatsapp"></span><span class="ic" aria-hidden="true">→</span></a><button class="sb light" id="codAgain"><span class="t" data-label="continuer la visite"></span><span class="ic" aria-hidden="true">→</span></button>`;
    rollAll(foot);
    $('#codAgain').onclick = () => { step = 'list'; toggleCart(false); renderCart(); };
    return;
  }
  cb.innerHTML = o?.sent
    ? `<div class="cod-done"><p class="cod-k">Commande ${o.ref}</p><h4>Merci, ${esc(o.customer.name.split(' ')[0])}.</h4><p>Le showroom vous appelle au ${esc(o.customer.phone)} pour confirmer la livraison à ${esc(o.customer.city)}. Vous réglez à la livraison, en espèces.</p></div>`
    : `<div class="cod-done"><p class="cod-k">Bientôt en ligne</p><h4>La commande en ligne ouvre très bientôt.</h4><p>Votre sélection et vos coordonnées sont gardées sur cet appareil. Pour commander dès aujourd’hui, appelez le showroom au <a href="tel:+212661507462">06 61 50 74 62</a> ou passez avenue Youssef Ibn Tachfine, à Tanger.</p></div>`;
  foot.innerHTML = `<button class="sb light" id="codAgain"><span class="t" data-label="${o?.sent ? 'continuer la visite' : 'revenir à la sélection'}"></span><span class="ic" aria-hidden="true">→</span></button>`;
  rollAll(foot);
  $('#codAgain').onclick = () => { step = 'list'; if (o?.sent) toggleCart(false); renderCart(); };
}
window.VHbuyNow = slug => { if (P[slug] && !cart.some(l => l.slug === slug)) { cart.push({ slug, q: 1 }); saveCart(); dispatchEvent(new CustomEvent('vh:add', { detail: { slug, q: 1 } })); }
  step = cart.length ? 'form' : 'list'; renderCart(); toggleCart(true); setTimeout(() => $('#codForm [name=name]')?.focus({ preventScroll: true }), 420); };
// the selection and a piece's panel never share the screen: opening one closes the other
function toggleCart(o, quiet) { body.classList.toggle('cart-open', o); $('#cart').inert = !o; if (o) { if (open) closeFocus(); closeGroups(); hideCursor(); setTimeout(() => (step === 'form' ? $('#codForm [name=name]') : $('#cartClose'))?.focus(), 60); } else { if (step === 'done') { step = 'list'; renderCart(); } if (!quiet) $('#bagBtn').focus({ preventScroll: true }); } }
$('#cart').inert = true;
$('#bagBtn').onclick = () => { if (step === 'form') { step = 'list'; renderCart(); } toggleCart(true); };   // Sélection always opens on the pieces, never on the form $('#cartClose').onclick = () => toggleCart(false); $('#cartScrim').onclick = () => toggleCart(false);
function flyToBag() {
  const im = $$('.slide img', car)[carIdx]; if (!im || RM) return;
  const a = im.getBoundingClientRect(), b = $('#bagBtn b').getBoundingClientRect(), c = im.cloneNode();
  c.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;z-index:99;pointer-events:none;translate:none;transform:none`;
  body.appendChild(c);
  gsap.to(c, { x: b.left + b.width / 2 - a.left - a.width / 2, y: b.top + b.height / 2 - a.top - a.height / 2, scale: .06, opacity: .6, duration: .85, ease: 'power3.inOut', onComplete: () => { c.remove(); const bb = $('#bagBtn'); bb.classList.remove('bump'); void bb.offsetWidth; bb.classList.add('bump'); } });
}
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
renderCart();

/* ───────── resize ───────── */
let rT, lastPhone = phone();
addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => {
  if (phone() !== lastPhone || Math.abs(Math.log(innerWidth / Math.max(1, innerHeight) / layoutAspect)) > .25) { lastPhone = phone(); columns(); }   // a new shape of screen, not a phone's address bar
  setBounds(); moveTo(drag.x, drag.y); cards.forEach(c => c.fit());
  if (open && !open.maison) { makeCarDrag(); goSlide(carIdx, { anim: false }); }
  if (open) { if (open.fromCol) gsap.set(gridPage, phone() ? { xPercent: 0, autoAlpha: 0 } : { xPercent: 60, autoAlpha: 1 }); else gsap.set(shift, { xPercent: phone() ? 100 : 60 }); gsap.set(brandEl, { ...brandAway(open.fromCol), duration: 0 }); fitTitle(); }
}, 150); });

/* ───────── a small handle for extras.js (the showroom clock, sound, the table, the gift finder) ───────── */
window.VHapp = { P, C, F, money, place, addToCart, toast, focusOn, VARLEAD, varCount, varWord, closeGroups, hideCursor, closeFocus, setGrid, rollAll,
  get open() { return open; }, get isGrid() { return isGrid; },
  openMaison() { closeGroups(); if (isGrid) setGrid(false, { quick: true }); openPanel({ title: 'La maison', maison: true }); } };
dispatchEvent(new Event('vh:ready'));

/* ───────── first load: the whole collection small, then the field comes close ───────── */
// the faces' stylesheet no longer holds the page (index.html): a title measured in the fallback face is measured again when they land
document.fonts?.addEventListener?.('loadingdone', () => { if (open) fitTitle(); });
const r0 = parse();
// the opening plays on every real arrival, a reload included; only Back or Forward into the site skips it (and a test can skip it through sessionStorage vhIntro = 'skip')
const navType = performance.getEntriesByType?.('navigation')?.[0]?.type;
let seen = navType === 'back_forward'; try { if (sessionStorage.getItem('vhIntro') === 'skip') seen = true; } catch (e) { }
if (r0.filter) setFilter(r0.filter, { quick: true });
updateViewBtn(); zoomButtons();
const finish = () => { booting = false; body.classList.remove('booting'); drag.enable(); setBounds(); sec.classList.add('ease'); };
const deep = r0.focus || r0.maison || r0.grid || r0.col;
if (RM || deep || seen) {
  feedHold = !!deep;   // a link to a piece, a collection or the house: what it opens loads first, the field behind it after
  dims(100); gsap.set(xp, { scale: 1 }); B = bounds(); const c = centre();
  gsap.set(sec, { x: clamp(c.x, B.minX, B.maxX), y: clamp(c.y, B.minY, B.maxY) }); drag.update(); feed(true);
  gsap.set(UI, { y: 0, opacity: 1 }); finish();
  if (r0.grid) setGrid(true, { quick: true });
  else if (r0.col) { setGrid(true, { quick: true }); showCol(r0.col); }
  else if (r0.focus) focusOn(r0.focus, { push: false });
  else if (r0.maison) openPanel({ title: 'La maison', maison: true, push: false });
  else { syncHash(); pop(visible(), { amount: RM ? 0 : .8 }); }
  if (deep) live().forEach(e => { if (!e._shown) { e._shown = true; gsap.set(e._img, { scale: 1 }); } });
  if (deep) {
    const go = () => { if (feedHold) { feedHold = false; if (!isGrid) feed(true); } }, im = r0.focus && $('#car .slide img');
    if (im) im.decode().then(go, go);
    setTimeout(go, im ? 2500 : 1200);
  }
} else {
  drag.disable(); dims(200); gsap.set(xp, { scale: .5 }); gsap.set(UI, { y: 30, opacity: 0 });
  const c = centre(); gsap.set(sec, { x: c.x, y: c.y }); drag.update(); feed(true);
  syncHash();
  // the opening starts once the dozen pieces nearest the centre are in (the screen's pictures load first, the smallest copy
  // that is sharp). Each piece still pops at its random moment of the same 1.5 s, or as soon as its picture lands if that is later
  const mid = visible().map(e => { const r = e.getBoundingClientRect(); return [Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2), e]; })
    .sort((a, b) => a[0] - b[0]).slice(0, 12).map(x => x[1]).filter(e => e._fed);
  await Promise.race([Promise.all(mid.map(e => e._img.decode().catch(() => { }))), new Promise(r => setTimeout(r, 1500))]);
  visible().forEach(e => {
    e._shown = true; const im = e._img, go = () => gsap.to(im, { scale: 1, duration: .5 * D, ease: 'back.out(1.7)', overwrite: 'auto' });
    gsap.delayedCall((.25 + Math.random() * 1.5) * D, () => { if (e._fed && im.complete) go(); else { im.addEventListener('load', go, { once: true }); im.addEventListener('error', go, { once: true }); } });
  });
  zoomXp(.5, 1, { duration: 2, delay: 2, onComplete: () => {
    const W = xp.offsetWidth, H = xp.offsetHeight; dims(100);
    gsap.set(sec, { x: drag.x + (xp.offsetWidth - W) / 2, y: drag.y + (xp.offsetHeight - H) / 2 }); drag.update();
    finish(); pop(visible().filter(e => !e._shown));
  } });
  gsap.to(UI, { y: 0, opacity: 1, duration: 1, ease: 'cubic.inOut', stagger: .2, delay: 3.5 });   // half a second before the field lands, as before
}
})();
