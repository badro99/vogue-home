/* Vogue Home v3 · « L’art de recevoir »
   One field: every piece of the shop at its real size, on an ivory cloth. Drag, throw, zoom.
   Click a piece and its collection opens beside it. The same pieces fold into a grid (Flip).
   Routes:  #/  ·  #/boutique (grid)  ·  #/c/<collection> (filter)  ·  #/p/<piece>  ·  #/maison */
(async () => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, n) => ((a % n) + n) % n;
const money = n => n.toLocaleString('fr-FR').replace(/\s/g, ' ') + ' MAD';
const P = Object.fromEntries(VH.products.map(p => [p.slug, p]));
const C = Object.fromEntries(VH.collections.map(c => [c.id, c]));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const body = document.body, stage = $('#stage'), field = $('#field'), grid = $('#grid'), label = $('#label');
const hasFlip = typeof Flip !== 'undefined' && typeof gsap !== 'undefined';
if (hasFlip) gsap.registerPlugin(Flip);
history.scrollRestoration = 'manual';

let F;
try { F = await (await fetch('img/f/index.json')).json(); }
catch (e) { F = Object.fromEntries(VH.products.map(p => [p.slug, { src: (p.top || p.img).src, w: (p.top || p.img).w, h: (p.top || p.img).h, pad: 0, cm: p.cmTop || p.cm }])); }

/* ───────── split buttons: the label is doubled and rolls up, letter by letter ───────── */
function roll(t) {
  const txt = t.dataset.label || t.textContent.trim();
  const ch = [...txt].map((c, i) => { const g = c === ' ' ? '&nbsp;' : c; return `<span class="ch" style="--i:${i}"><span>${g}</span><span>${g}</span></span>`; }).join('');
  t.innerHTML = `<span class="sr">${txt}</span><span aria-hidden="true">${ch}</span>`;
}
const rollAll = (r = document) => $$('.sb .t', r).forEach(roll);
rollAll();

/* ───────── the pieces ───────── */
const ORDER = (() => {   // deal the collections like cards, so every column mixes them
  const cols = VH.collections.map(c => VH.products.filter(p => p.col === c.id).map(p => p.slug));
  const out = [], max = Math.max(...cols.map(l => l.length));
  for (let i = 0; i < max; i++) for (let j = 0; j < cols.length; j++) { const l = cols[(j + i) % cols.length]; if (i < l.length) out.push(l[i]); }
  return out;
})();
const pieces = ORDER.map(slug => {
  const p = P[slug], f = F[slug];
  const a = document.createElement('a');
  a.className = 'pc'; a.href = '#/p/' + slug; a.dataset.slug = slug; a.setAttribute('role', 'listitem');
  a.setAttribute('aria-label', `${p.name}, ${money(p.price)}`);
  const im = new Image(); im.alt = ''; im.decoding = 'async'; im.draggable = false; im.src = f.src; a.appendChild(im);
  a._p = p; a._f = f; a._cm = p.col === 'chariots' ? Math.min(f.cm, 46) : f.cm;   // a chariot at full scale would swallow the field
  field.appendChild(a);
  return a;
});
const bySlug = Object.fromEntries(pieces.map(e => [e.dataset.slug, e]));

/* size a piece so that its object (not the shadow margin) spans `objMax` px */
function sizeTo(e, objMax) {
  const f = e._f, pad = f.pad || 0, src = Math.max(f.w, f.h) / (1 + 2 * pad), s = objMax / src;
  e._w = f.w * s; e._h = f.h * s; e._ow = e._w - 2 * pad * objMax; e._oh = e._h - 2 * pad * objMax;
  e.style.width = e._w + 'px'; e.style.height = e._h + 'px'; e.style.aspectRatio = '';
}

/* ───────── field layout: staggered columns, balanced, wrapping ───────── */
const ZMAX = () => wrap ? 1.8 : 2.6;
let K = 8, WW = 1, HH = 1, wrap = true, vis = pieces.slice(), maxHalf = 200;
let camX = 0, camY = 0, zoom = 1, zTarget = 1, zMin = .5, vx = 0, vy = 0, dirty = true, flipping = false;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function layout() {
  const vw = innerWidth, ph = vw <= 760, n = vis.length;
  K = ph ? 4.4 : clamp(vw / 165, 6.2, 9.2);
  wrap = n >= 18;
  const big = Math.max(...vis.map(e => e._cm));
  const colW = (wrap ? (ph ? 46 : 46) : Math.min(52, big * 1.15 + 10)) * K, gap = (ph ? 7 : 7) * K;
  let cols = ph ? 5 : 8;
  if (!wrap) cols = clamp(Math.round(Math.sqrt(n * (ph ? .9 : 1.8))), 2, cols);
  const colH = Array(cols).fill(0), items = [...Array(cols)].map(() => []);
  seed = 11; maxHalf = 0;
  for (const e of vis) {
    sizeTo(e, e._cm * K);
    maxHalf = Math.max(maxHalf, e._w / 2, e._h / 2);
    let c = 0; for (let i = 1; i < cols; i++) if (colH[i] < colH[c] - 1) c = i;
    items[c].push(e); colH[c] += e._oh + gap;
  }
  HH = Math.max(...colH); WW = cols * colW;
  items.forEach((list, c) => {
    const extra = wrap ? (HH - colH[c]) / Math.max(1, list.length) : 0;
    let y = wrap ? (c % 2) * (HH / Math.max(1, list.length)) * .5 : (HH - colH[c]) / 2 + (c % 2) * gap * .8;
    for (const e of list) {
      const slot = e._oh + gap + extra;
      e._wx = (c + .5) * colW + (rnd() - .5) * Math.max(0, colW - e._ow - gap * .5);   // stays inside its column
      e._wy = y + slot / 2;
      y += slot;
    }
  });
  if (!wrap) HH += gap;
  zMin = wrap ? Math.max(vw / (WW - 2 * maxHalf), innerHeight / (HH - 2 * maxHalf)) * 1.02 : .35;
  dirty = true;
}
function fitZoom() {
  const vw = innerWidth, vh = innerHeight;
  if (wrap) zTarget = zoom = clamp(1, zMin, ZMAX());
  else { const z = Math.min((vw - (vw <= 760 ? 48 : 200)) / WW, (vh - 220) / HH, ZMAX()); zTarget = zoom = Math.max(.35, z); }
  camX = WW / 2; camY = HH / 2;
}
function render() {
  const vw = innerWidth, vh = innerHeight, cx = vw / 2, cy = vh / 2;
  for (const e of vis) {
    let dx = e._wx - camX, dy = e._wy - camY;
    if (wrap) { dx = mod(dx + WW / 2, WW) - WW / 2; dy = mod(dy + HH / 2, HH) - HH / 2; }
    const sx = cx + dx * zoom, sy = cy + dy * zoom, hw = e._w * zoom / 2, hh = e._h * zoom / 2;
    e._sx = sx; e._sy = sy;
    const off = sx + hw < -40 || sx - hw > vw + 40 || sy + hh < -40 || sy - hh > vh + 40;
    if (!off) e.style.transform = `translate3d(${sx - hw}px,${sy - hh}px,0) scale(${zoom})`;
    else if (!e._off) e.style.transform = 'translate3d(-9999px,-9999px,0)';
    e._off = off;
  }
  stage.style.backgroundPosition = `${cx - camX * zoom}px ${cy - camY * zoom}px`;
  stage.style.backgroundSize = 700 * zoom + 'px auto';
  if (labelOn) placeLabel(labelOn);
}

/* the object itself, not its baked shadow margin, takes the pointer; the smallest wins */
function hitTest(x, y) {
  let best = null, area = Infinity;
  for (const e of vis) {
    if (e._off) continue;
    const hw = e._ow * zoom / 2, hh = e._oh * zoom / 2;
    if (Math.abs(x - e._sx) <= hw && Math.abs(y - e._sy) <= hh && hw * hh < area) { best = e; area = hw * hh; }
  }
  return best;
}

/* ───────── drag, throw, wheel, pinch, keys ───────── */
let drag = null, suppressClick = false, labelOn = null;
const pts = new Map();
const isField = () => !body.classList.contains('gridview') && !flipping;
stage.addEventListener('pointerdown', e => {
  suppressClick = false; stage.style.cursor = '';
  if (!isField() || e.button > 0) return;
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pts.size === 2) { const [a, b] = [...pts.values()]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), z: zTarget, moved: 99 }; return; }
  drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, cx: camX, cy: camY, moved: 0, t: performance.now() };
  vx = vy = 0; stage.setPointerCapture(e.pointerId); hideLabel();
});
stage.addEventListener('pointermove', e => {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!drag) { hover(e); return; }
  if (drag.pinch) { if (pts.size === 2) { const [a, b] = [...pts.values()]; zTarget = clamp(drag.z * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch, zMin, ZMAX()); } return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
  if (drag.moved > 4) stage.classList.add('dragging');
  if (drag.moved > 6 && open && innerWidth > 760) closeFocus();
  camX = drag.cx - dx / zoom; camY = drag.cy - dy / zoom;
  const now = performance.now(), dt = Math.max(1, now - drag.t) / 16.67;
  vx = lerp(vx, -(e.clientX - drag.lx) / zoom / dt, .6); vy = lerp(vy, -(e.clientY - drag.ly) / zoom / dt, .6);
  drag.lx = e.clientX; drag.ly = e.clientY; drag.t = now; dirty = true;
  if (drag.moved > 20) $('#zoom').classList.add('used');
});
const up = e => {
  pts.delete(e.pointerId);
  if (!drag) return;
  stage.classList.remove('dragging');
  if (drag.pinch) { if (pts.size === 1) { const [q] = [...pts.values()]; drag = { x: q.x, y: q.y, lx: q.x, ly: q.y, cx: camX, cy: camY, moved: 99, t: performance.now() }; } else if (!pts.size) drag = null; return; }
  if (performance.now() - drag.t > 90) vx = vy = 0;      // held still before letting go: no throw
  if (drag.moved > 6) suppressClick = true;
  else if (e.type === 'pointerup') {
    vx = vy = 0;
    const pc = hitTest(e.clientX, e.clientY);
    if (pc) { suppressClick = true; focusOn(pc.dataset.slug, pc); }
  }
  drag = null;
};
stage.addEventListener('click', e => { if (suppressClick && !e.target.closest('.gc')) { suppressClick = false; e.preventDefault(); e.stopPropagation(); } }, true);
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', e => {
  if (!isField()) { if (flipping && e.ctrlKey) e.preventDefault(); return; }
  e.preventDefault(); hideLabel();
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  if (e.ctrlKey) { zTarget = clamp(zTarget * Math.exp(-e.deltaY * k * .01), zMin, ZMAX()); return; }
  camX += clamp(e.deltaX * k, -160, 160) / zoom; camY += clamp(e.deltaY * k, -160, 160) / zoom; dirty = true;
  $('#zoom').classList.add('used');
}, { passive: false });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (body.classList.contains('cart-open')) toggleCart(false); else if (body.classList.contains('focus')) closeFocus(); else closeGroups(); return; }
  if (!isField() || body.classList.contains('focus') || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (m) { e.preventDefault(); vx += m[0] * 9 / zoom; vy += m[1] * 9 / zoom; }
});
$$('#zoom [data-z]').forEach(b => b.onclick = () => { zTarget = clamp(zTarget * (b.dataset.z > 0 ? 1.3 : 1 / 1.3), zMin, ZMAX()); $('#zoom').classList.add('used'); });
// a keyboard focus on a piece brings it to the centre of the field
field.addEventListener('focusin', e => { const pc = e.target.closest('.pc'); if (pc && isField() && pc._off !== undefined && (pc._sx < 80 || pc._sx > innerWidth - 80 || pc._sy < 80 || pc._sy > innerHeight - 80)) { camX += (pc._sx - innerWidth / 2) / zoom; camY += (pc._sy - innerHeight / 2) / zoom; dirty = true; } });

function bound() {   // a small set does not wrap: keep it in view, with a soft edge
  if (wrap) return;
  const sx = Math.max(0, (WW * zoom - innerWidth) / 2 + 40) / zoom, sy = Math.max(0, (HH * zoom - innerHeight) / 2 + 60) / zoom;
  const tx = clamp(camX, WW / 2 - sx, WW / 2 + sx), ty = clamp(camY, HH / 2 - sy, HH / 2 + sy);
  if (!drag) { camX = lerp(camX, tx, .12); camY = lerp(camY, ty, .12); if (Math.abs(camX - tx) > .5 || Math.abs(camY - ty) > .5) dirty = true; }
}
let last = performance.now();
(function loop(now) {
  const dt = Math.min(3, (now - last) / 16.67); last = now;
  if (!drag && (Math.abs(vx) > .01 || Math.abs(vy) > .01)) { camX += vx * dt; camY += vy * dt; const fr = Math.pow(.935, dt); vx *= fr; vy *= fr; dirty = true; }
  if (Math.abs(zTarget - zoom) > .0005) { zoom = lerp(zoom, zTarget, RM ? 1 : .16); dirty = true; }
  bound();
  if (dirty && !flipping && !body.classList.contains('gridview')) { render(); dirty = false; }
  requestAnimationFrame(loop);
})(last);

/* ───────── hover label: + Name · price, pinned to the piece ───────── */
function hover(e) {
  if (e.pointerType !== 'mouse' || body.classList.contains('focus') || !isField()) return;
  const pc = hitTest(e.clientX, e.clientY);
  stage.style.cursor = pc ? 'pointer' : '';
  if (pc === labelOn) return;
  if (!pc) { hideLabel(); return; }
  labelOn = pc; $('b', label).textContent = pc._p.name; $('em', label).textContent = money(pc._p.price);
  placeLabel(pc); label.classList.add('on');
}
function placeLabel(pc) {
  const x = pc._sx - pc._ow * zoom * .34, y = pc._sy + pc._oh * zoom * .28;
  label.style.left = Math.round(x) + 'px'; label.style.top = Math.round(y) + 'px';
}
function hideLabel() { labelOn = null; label.classList.remove('on'); }
stage.addEventListener('pointerleave', hideLabel);

/* clicks: a link is a link for keyboards and new tabs, the field handles the pointer */
document.addEventListener('click', e => {
  const pc = e.target.closest('.pc');
  const box = e.target.closest('.gc .box');
  if (!pc && !box) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;   // let a new tab open
  e.preventDefault();
  if (suppressClick) { suppressClick = false; return; }
  const slug = (pc || box).dataset.slug || box.closest('.gc').dataset.slug;
  focusOn(slug, bySlug[slug]);
});

/* ───────── grid view (the same pieces, folded with Flip) ───────── */
const cards = {};
grid.innerHTML = pieces.map(e => { const p = e._p; return `<div class="gc" role="listitem" data-slug="${p.slug}"><div class="box" data-slug="${p.slug}"><div class="slot"></div><span class="go sb dark small" aria-hidden="true"><span class="t" data-label="voir">voir</span><span class="ic">→</span></span></div><div class="meta"><b>${p.name}</b><span>${money(p.price)}</span></div></div>`; }).join('');
rollAll(grid);
$$('.gc', grid).forEach(g => cards[g.dataset.slug] = g);
let isGrid = false;
function gridSize(e) {
  const box = $('.box', cards[e.dataset.slug]), w = box.clientWidth || 300;
  sizeTo(e, w * .74 * clamp(Math.sqrt(e._cm / 45), .42, 1));
  // in the card the size is a share of the card, so the grid can reflow (panel open, resize) without a re-measure
  e.style.width = (e._w / w * 100) + '%'; e.style.height = 'auto'; e.style.aspectRatio = e._f.w + ' / ' + e._f.h;
}
function setGrid(on, { animate = true } = {}) {
  if (on === isGrid) return;
  closeGroups(); hideLabel();
  const live = pieces.filter(e => !e.classList.contains('out'));
  const state = hasFlip && animate && !RM ? Flip.getState(live) : null;
  isGrid = on;
  if (on) {
    body.classList.add('gridview'); grid.setAttribute('aria-hidden', 'false'); field.setAttribute('aria-hidden', 'true');
    scrollTo(0, 0);
    pieces.forEach(e => { $('.slot', cards[e.dataset.slug]).appendChild(e); e.style.transform = ''; e.style.visibility = ''; e._off = undefined; gridSize(e); });
  } else {
    body.classList.remove('gridview'); grid.setAttribute('aria-hidden', 'true'); field.removeAttribute('aria-hidden');
    pieces.forEach(e => field.appendChild(e));
    layout(); if (!wrap) fitZoom(); render();
  }
  updateViewBtn();
  if (state) {
    flipping = true;
    Flip.from(state, { duration: 1.05, ease: 'power2.inOut', absolute: true, stagger: .008, simple: true,
      onComplete: () => { gsap.set(pieces, { clearProps: 'transform,position,top,left,translate,rotate,scale' }); flipping = false; dirty = true; if (!isGrid) render(); } });
  }
  syncHash();
}
function updateViewBtn() {
  const b = $('#viewBtn'), t = $('.t', b);
  t.dataset.label = isGrid ? 'vue libre' : 'vue grille'; roll(t);
  $('.ic i', b).className = isGrid ? 'dots free' : 'dots';
  b.setAttribute('aria-pressed', isGrid); b.setAttribute('aria-label', t.dataset.label);
}
$('#viewBtn').onclick = () => setGrid(!isGrid);

/* ───────── filters ───────── */
let filter = null;
const fp = $('#filterPills');
fp.innerHTML = `<button class="pill x" data-close="filter" aria-label="Fermer les filtres"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></button>
  <button class="pill" data-f="" aria-pressed="true">tout <small>${pieces.length}</small></button>` +
  VH.collections.map(c => `<button class="pill" data-f="${c.id}" aria-pressed="false">${c.name.toLowerCase()} <small>${VH.products.filter(p => p.col === c.id).length}</small></button>`).join('');
$$('[data-f]', fp).forEach(b => b.onclick = () => setFilter(b.dataset.f || null));
function setFilter(id, { animate = true } = {}) {
  if (id === filter) return;
  hideLabel();
  const before = pieces.filter(e => !e.classList.contains('out'));
  const state = hasFlip && animate && !RM ? Flip.getState(before) : null;
  filter = id;
  pieces.forEach(e => { const out = !!id && e._p.col !== id; e.classList.toggle('out', out); cards[e.dataset.slug].classList.toggle('out', out); e.toggleAttribute('inert', out); });
  vis = pieces.filter(e => !e.classList.contains('out'));
  $$('[data-f]', fp).forEach(b => b.setAttribute('aria-pressed', (b.dataset.f || null) === id));
  $('#filterBtn .t').dataset.label = id ? C[id].name.toLowerCase() : 'filtrer'; roll($('#filterBtn .t'));
  if (isGrid) vis.forEach(gridSize);
  else { layout(); fitZoom(); render(); }
  if (state) {
    flipping = true;
    Flip.from(state, { targets: vis, duration: .95, ease: 'power2.inOut', absolute: !isGrid, stagger: .01, simple: true,
      onEnter: els => gsap.fromTo(els, { opacity: 0, scale: .85 }, { opacity: 1, scale: 1, duration: .6, delay: .35, ease: 'power2.out' }),
      onComplete: () => { gsap.set(pieces, { clearProps: 'transform,position,top,left,opacity,scale,translate,rotate' }); flipping = false; dirty = true; } });
  }
  syncHash();
}

/* bottom bar groups open in place */
const groups = { menu: $('#menuGrp'), filter: $('#filterGrp') };
function openGroup(n) { $('#bar').classList.toggle('has-open', !!n); Object.entries(groups).forEach(([k, g]) => { g.classList.toggle('open', k === n); $('.pills', g).inert = k !== n; $('.sb', g).setAttribute('aria-expanded', k === n); }); }
function closeGroups() { openGroup(null); }
$('#menuBtn').onclick = () => openGroup('menu');
$('#filterBtn').onclick = () => openGroup('filter');
$$('[data-close]').forEach(b => b.onclick = closeGroups);
$$('#menuPills a[href^="#/"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeGroups(); const h = a.getAttribute('href').slice(2); if (h === 'maison') openMaison(true); else if (h === 'boutique') { closeFocus('switch'); setFilter(null); setGrid(true); syncHash(); } }));

/* ───────── focus panel ───────── */
const focusEl = $('#focus'), fBody = $('#fBody'), fly = $('#fly');
let open = null;   // { slug | maison, pushed, src }
const SERV = `<div class="f-serv"><div><b>Livraison</b>Tanger 20 MAD, partout au Maroc 35 MAD</div><div><b>Paiement</b>À la livraison</div><div><b>Cadeau</b>Emballage offert, carte écrite à la main</div><div><b>Showroom</b>Avenue Youssef Ibn Tachfine, Tanger</div></div>`;
function pieceHTML(p) {
  const c = C[p.col], mates = VH.products.filter(q => q.col === p.col);
  return `<p class="f-k">${c.universe} · ${mates.length} pièces</p><h2 class="f-h" id="fTitle">${c.name}</h2>
    <div class="f-main"><div class="f-thumbs" role="group" aria-label="Les pièces de la collection">${mates.map(q => `<button data-s="${q.slug}" aria-label="${q.name}" aria-current="${q.slug === p.slug}"><img src="${F[q.slug].src}" alt=""></button>`).join('')}</div>
      <div class="f-stage"><img id="fImg" alt=""></div></div>
    <div class="f-info"><h3 id="fName"></h3><div class="f-row"><span id="fSub"></span><span class="price" id="fPrice"></span></div><p class="f-desc" id="fDesc"></p>
      <div class="f-cta"><button class="sb dark" id="addBtn"><span class="t" data-label="ajouter à la sélection">ajouter à la sélection</span><span class="ic" aria-hidden="true">+</span></button>
      <button class="sb light" id="colBtn"><span class="t" data-label="toute la collection">toute la collection</span><span class="ic" aria-hidden="true">→</span></button></div>${SERV}</div>`;
}
function fill(p, swap) {
  const im = $('#fImg'), big = p.top || p.img;
  im.src = big.src; im.alt = p.name;
  if (swap) { im.classList.remove('swap'); void im.offsetWidth; im.classList.add('swap'); }
  $('#fName').textContent = p.name; $('#fSub').textContent = p.sub;
  $('#fPrice').innerHTML = `${p.price.toLocaleString('fr-FR').replace(/\s/g, ' ')}<small>MAD</small>`;
  $('#fDesc').textContent = p.desc;
  $$('.f-thumbs button', fBody).forEach(b => b.setAttribute('aria-current', b.dataset.s === p.slug));
}
function focusOn(slug, src) {
  const p = P[slug]; if (!p) return;
  closeGroups(); hideLabel();
  const same = open && !open.maison && P[open.slug].col === p.col;
  if (open && same) { open.slug = slug; fill(p, true); history.replaceState(null, '', '#/p/' + slug); return; }
  fBody.innerHTML = pieceHTML(p); rollAll(fBody); fill(p, false); fBody.scrollTop = 0;
  $$('.f-thumbs button', fBody).forEach(b => b.onclick = () => focusOn(b.dataset.s));
  $('#addBtn').onclick = () => { addToCart(open.slug, 1); flyToBag(); };
  $('#colBtn').onclick = () => { const col = P[open.slug].col; closeFocus('switch'); setFilter(col); };
  const wasOpen = !!open;
  const pushed = wasOpen ? open.pushed : location.hash !== '#/p/' + slug;
  if (!wasOpen && pushed) history.pushState({ f: 1 }, '', '#/p/' + slug); else history.replaceState(history.state, '', '#/p/' + slug);
  open = { slug, pushed, src: src || null };
  showPanel(open.src);
}
let focusT;
function showPanel(src) {
  focusEl.setAttribute('aria-hidden', 'false'); focusEl.inert = false; $('#fClose').inert = false;
  const go = () => { body.classList.add('focus'); clearTimeout(focusT); focusT = setTimeout(() => open && focusEl.focus({ preventScroll: true }), 820); };
  const sr = src && src.getBoundingClientRect();
  if (!src || RM || src._off || !sr.width || sr.bottom < 0 || sr.top > innerHeight) { go(); return; }
  // the piece flies from the field into the panel while the panel slides in
  const im = $('#fImg');
  const run = () => {
    const pr = focusEl.getBoundingClientRect(), ir = im.getBoundingClientRect();
    const ph = innerWidth <= 760, ox = ph ? 0 : -pr.left, oy = ph ? (innerHeight - pr.height) - pr.top : 0;
    const objMax = Math.max(ir.width, ir.height), pad = (src._f.pad || 0) * objMax;
    const f = src._f, s = objMax / (Math.max(f.w, f.h) / (1 + 2 * (f.pad || 0)));
    const tw = f.w * s, th = f.h * s, tx = ir.left + ox + ir.width / 2 - tw / 2, ty = ir.top + oy + ir.height / 2 - th / 2;
    const a = src.getBoundingClientRect();
    const c = new Image(); c.src = src.firstChild.src; c.style.width = a.width + 'px'; c.style.height = a.height + 'px'; fly.appendChild(c);
    src.style.opacity = '0'; im.style.opacity = '0';
    const k = tw / a.width;
    c.animate([{ transform: `translate(${a.left}px,${a.top}px) scale(1)` }, { transform: `translate(${tx}px,${ty}px) scale(${k})` }], { duration: 820, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' })
      .onfinish = () => { im.style.opacity = ''; c.remove(); src.style.opacity = ''; };
    void pad;
  };
  if (im.complete && im.naturalWidth) { run(); go(); } else { im.onload = () => { im.onload = null; run(); }; go(); }
}
/* mode: undefined = the visitor closed it (Back pops our entry), 'history' = Back already did,
   'switch' = closing on the way to another state (replace, never an async back) */
function closeFocus(mode) {
  if (!open) return;
  const o = open; open = null; clearTimeout(focusT);
  body.classList.remove('focus'); focusEl.setAttribute('aria-hidden', 'true'); focusEl.inert = true; $('#fClose').inert = true;
  if (mode !== 'history') { if (o.pushed && !mode) { ignorePop = true; history.back(); } else history.replaceState(null, '', baseHash()); }
  const back = bySlug[o.slug], had = focusEl.contains(document.activeElement) || document.activeElement === $('#fClose');
  if (had && back && !isGrid && !back.classList.contains('out') && mode !== 'switch') setTimeout(() => back.focus({ preventScroll: true }), 50);
}
focusEl.inert = true; $('#fClose').inert = true;
$('#fClose').onclick = () => closeFocus();
// a press on the open field closes the panel; a press on a piece swaps it instead
stage.addEventListener('pointerdown', e => { if (open && innerWidth > 760 && !e.target.closest('.gc') && !(isField() && hitTest(e.clientX, e.clientY))) closeFocus(); }, true);

/* la maison, in the same panel */
function openMaison(push) {
  closeGroups(); hideLabel();
  const H = { 1: '10h30 – 20h30', 2: '10h30 – 20h30', 3: '10h30 – 20h30', 4: '10h30 – 20h30', 5: '10h30 – 12h30 · 13h30 – 20h30', 6: '10h30 – 20h30', 0: 'Fermé' };
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'], today = new Date().getDay();
  fBody.innerHTML = `<p class="f-k">La maison</p><h2 class="f-h" id="fTitle">Vogue Home, Tanger</h2>
    <p class="m-lede">Une adresse pour celles et ceux qui reçoivent. Porcelaine, cristal, linge brodé, bougies et objets de caractère, choisis un par un pour composer des tables qui se souviennent.</p>
    <p class="m-body">Au showroom de l’avenue Youssef Ibn Tachfine, plus de trois mille pièces attendent d’être touchées, comparées, assemblées. L’équipe vous aide à composer un service, une table de fête ou un cadeau, et chaque pièce part emballée à la main.</p>
    <p class="m-body">Les grandes maisons européennes y côtoient l’artisanat marocain, le zellige, la chebka, le laiton ciselé, pour une table à la fois d’ici et d’ailleurs.</p>
    <div class="m-info"><h4>Le showroom</h4><address>Avenue Youssef Ibn Tachfine<br>Résidence Chahbae C · Tanger<br><a href="tel:+212661507462">06 61 50 74 62</a></address>
    <ul class="hours">${[1, 2, 3, 4, 5, 6, 0].map(d => `<li class="${d === today ? 'today' : ''}"><span>${days[d]}</span><span>${H[d]}</span></li>`).join('')}</ul></div>
    <div class="f-cta"><a class="sb dark" href="https://wa.me/212661507462" target="_blank" rel="noopener"><span class="t" data-label="nous écrire sur WhatsApp">nous écrire sur WhatsApp</span><span class="ic" aria-hidden="true">→</span></a></div>${SERV}`;
  rollAll(fBody); fBody.scrollTop = 0;
  let pushed;
  if (open) { pushed = open.pushed; history.replaceState(history.state, '', '#/maison'); }
  else { pushed = push && location.hash !== '#/maison'; if (pushed) history.pushState({ f: 1 }, '', '#/maison'); }
  open = { maison: true, slug: null, pushed, src: null };
  showPanel(null);
}

/* ───────── routing: the hash mirrors the state, back closes the panel ───────── */
let ignorePop = false;
function baseHash() { return filter ? '#/c/' + filter : isGrid ? '#/boutique' : '#/'; }
function syncHash() { if (!open) history.replaceState(null, '', baseHash()); }
function parse(h = location.hash) {
  const m = h.replace(/^#\/?/, '').split('/');
  if (m[0] === 'p' && P[m[1]]) return { focus: m[1] };
  if (m[0] === 'c' && C[m[1]]) return { filter: m[1] };
  if (m[0] === 'boutique') return { grid: true };
  if (m[0] === 'maison') return { maison: true };
  return {};
}
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; return; }
  const r = parse();
  if (r.focus) { if (!open || open.slug !== r.focus) focusOn(r.focus, null); return; }
  if (r.maison) { if (!open || !open.maison) openMaison(false); return; }
  if (open) closeFocus(true);
  if (r.filter !== undefined) setFilter(r.filter); else if (filter) setFilter(null);
  if (!r.filter && !!r.grid !== isGrid) setGrid(!!r.grid);
});
$('.brand').addEventListener('click', e => { e.preventDefault(); closeFocus('switch'); setFilter(null); setGrid(false); });

/* ───────── selection (cart) ───────── */
let cart = [];
try { const m = {}; for (const l of JSON.parse(localStorage.getItem('vh2cart') || '[]')) { const q = Math.floor(+l?.q); if (l && P[l.slug] && q > 0) m[l.slug] = Math.min(99, (m[l.slug] || 0) + q); } cart = Object.entries(m).map(([slug, q]) => ({ slug, q })); } catch (e) { cart = []; }
let zone = 'tanger';
const saveCart = () => { try { localStorage.setItem('vh2cart', JSON.stringify(cart)); } catch (e) { } };
function addToCart(slug, q) { const l = cart.find(x => x.slug === slug); if (l) l.q += q; else cart.push({ slug, q }); saveCart(); renderCart(); toast(`${P[slug].name} · ajouté à votre sélection`); }
function renderCart() {
  const n = cart.reduce((a, l) => a + l.q, 0); $('#bagCount').textContent = n;
  const cb = $('#cartBody'), foot = $('#cartFoot');
  if (!cart.length) { cb.innerHTML = '<p class="empty">Votre sélection est vide.</p>'; foot.innerHTML = ''; return; }
  cb.innerHTML = cart.map(l => { const p = P[l.slug]; return `<div class="line"><img src="${F[l.slug].src}" alt=""><div><b>${p.name}</b><small>${p.sub}</small><div class="q"><button data-s="${l.slug}" data-d="-1" aria-label="Retirer un">−</button><span>${l.q}</span><button data-s="${l.slug}" data-d="1" aria-label="Ajouter un">+</button></div></div><span>${money(p.price * l.q)}</span></div>`; }).join('');
  const sub = cart.reduce((a, l) => a + P[l.slug].price * l.q, 0), ship = zone === 'tanger' ? 20 : 35;
  foot.innerHTML = `<div class="seg"><button data-z="tanger" class="${zone === 'tanger' ? 'on' : ''}">Tanger · 20 MAD</button><button data-z="maroc" class="${zone === 'maroc' ? 'on' : ''}">Autres villes · 35 MAD</button></div>
    <div class="tot"><span>Sous-total</span><span>${money(sub)}</span></div><div class="tot"><span>Livraison</span><span>${money(ship)}</span></div>
    <div class="tot big"><span>Total</span><span>${money(sub + ship)}</span></div><button class="sb dark" id="orderBtn"><span class="t" data-label="commander · paiement à la livraison">commander</span><span class="ic" aria-hidden="true">→</span></button>`;
  rollAll(foot);
  $$('[data-d]', cb).forEach(b => b.onclick = () => { const l = cart.find(x => x.slug === b.dataset.s); l.q += +b.dataset.d; if (l.q <= 0) cart = cart.filter(x => x !== l); saveCart(); renderCart(); });
  $$('.seg [data-z]', foot).forEach(b => b.onclick = () => { zone = b.dataset.z; renderCart(); });
  $('#orderBtn').onclick = () => toast('Démo : la commande serait envoyée au showroom Vogue Home.');
}
function toggleCart(o) { body.classList.toggle('cart-open', o); $('#cart').inert = !o; if (o) { closeGroups(); setTimeout(() => $('#cartClose').focus(), 60); } else $('#bagBtn').focus({ preventScroll: true }); }
$('#cart').inert = true;
$('#bagBtn').onclick = () => toggleCart(true);
$('#cartClose').onclick = () => toggleCart(false);
$('#cartScrim').onclick = () => toggleCart(false);
function flyToBag() {
  const im = $('#fImg'); if (!im) return;
  const a = im.getBoundingClientRect(), b = $('#bagBtn b').getBoundingClientRect();
  const c = new Image(); c.src = im.src; c.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;object-fit:contain;z-index:99;pointer-events:none`;
  body.appendChild(c);
  c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.06)`, opacity: .6 }], { duration: RM ? 1 : 850, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' })
    .onfinish = () => { c.remove(); const bb = $('#bagBtn'); bb.classList.remove('bump'); void bb.offsetWidth; bb.classList.add('bump'); };
}
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
renderCart();

/* ───────── resize ───────── */
let lastW = innerWidth, rT;
addEventListener('resize', () => {
  clearTimeout(rT);
  rT = setTimeout(() => {
    if (isGrid) { vis.forEach(gridSize); return; }
    const fx = camX / WW, fy = camY / HH, wC = Math.abs(innerWidth - lastW) > 40; lastW = innerWidth;
    layout(); if (wC) { camX = fx * WW; camY = fy * HH; } zTarget = zoom = clamp(zoom, zMin, ZMAX()); dirty = true;
  }, 180);
});

/* ───────── the ground: ivory linen, if the tile is there ───────── */
const tile = new Image(); tile.onload = () => { stage.style.backgroundImage = `url(${tile.src})`; }; tile.src = 'img/s/linen-ivory.webp';

/* ───────── first paint, the cloth rolls up once ───────── */
const r0 = parse();
if (r0.filter) setFilter(r0.filter, { animate: false });
layout(); fitZoom(); render();
if (r0.grid || (RM && !r0.filter && !r0.focus)) setGrid(true, { animate: false });
updateViewBtn();
const reveal = () => {
  body.classList.remove('booting');
  if (RM) return;
  const cx = innerWidth / 2, cy = innerHeight / 2;
  vis.forEach(e => { if (e._off) return; const d = Math.hypot(e._sx - cx, e._sy - cy);
    e.firstChild.animate([{ opacity: 0, transform: 'scale(1.18)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 900, delay: 80 + d * .5, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' }); });
};
let seen = false; try { seen = !!sessionStorage.getItem('vhIntro'); } catch (e) { }
if (!seen && !RM && !r0.focus && !r0.maison) {
  try { sessionStorage.setItem('vhIntro', '1'); } catch (e) { }
  const cur = $('#curtain'), cloth = $('.c-cloth', cur), rl = $('.c-roll', cur), H = innerHeight + 40;
  cur.classList.add('on', 'titled'); cloth.style.height = H + 'px'; rl.style.top = H + 'px';
  let started = false;
  const lift = () => {
    if (started) return; started = true;
    const t0 = performance.now(), dur = 1100;
    const f = now => {
      const t = clamp((now - t0) / dur, 0, 1), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, h = (1 - e) * H;
      cloth.style.height = h + 'px'; rl.style.top = h + 'px'; rl.style.backgroundPosition = `0 ${h * 1.7}px`; rl.style.height = (58 - 22 * (h / H)) + 'px';
      if (t > .15) cur.classList.remove('titled');
      if (t < 1) requestAnimationFrame(f); else cur.classList.remove('on');
    };
    requestAnimationFrame(f); setTimeout(reveal, 380);
  };
  cur.addEventListener('pointerdown', lift, { once: true });
  Promise.race([Promise.all(pieces.slice(0, 14).map(e => e.firstChild.decode().catch(() => { }))), new Promise(r => setTimeout(r, 1800))]).then(() => setTimeout(lift, 900));
} else reveal();
if (r0.focus) focusOn(r0.focus, null);
else if (r0.maison) openMaison(false);
else syncHash();
})();
