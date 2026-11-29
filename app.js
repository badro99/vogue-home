/* Vogue Home v2 · « L’art de recevoir »
   One page, hash routes:  #/  ·  #/boutique  ·  #/maison  ·  #/c/<collection>  ·  #/p/<product>
   Every universe is a set of real photographs (generated top-down or front-on) placed at their real size. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, n) => ((a % n) + n) % n;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const P = Object.fromEntries(VH.products.map(p => [p.slug, p]));
const C = Object.fromEntries(VH.collections.map(c => [c.id, c]));
const money = n => n.toLocaleString('fr-FR').replace(/\s/g, ' ') + ' MAD';
const ROUND = new Set(['assiette-filet-or', 'assiette-emeraude', 'sous-assiette-perlee', 'assiette-creuse-zellige', 'plat-ovale-medina',
  'assiette-dessert-marbre', 'plateau-chebka', 'sucrier-medina', 'tasses-cafe-emeraude', 'verres-the-fes', 'ronds-serviette-laiton']);
history.scrollRestoration = 'manual';

const imgCache = new Map();
function load(src) {
  if (!imgCache.has(src)) imgCache.set(src, new Promise(res => { const i = new Image(); i.onload = i.onerror = () => res(i); i.src = src; }));
  return imgCache.get(src);
}
const timeout = (pr, ms) => Promise.race([pr, new Promise(r => setTimeout(r, ms))]);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

/* ───────── a piece : one product photo, placed at real size ───────── */
function viewOf(p, view, part) {
  if (part != null) {
    const im = p.parts[part], s = Math.max(p.img.w, p.img.h) / p.cm;
    return { im, wcm: im.w / s, hcm: im.h / s, top: true };
  }
  const im = view === 'top' ? p.top : p.img;
  const cm = view === 'top' ? p.cmTop : p.cm;
  const top = view === 'top' || p.angle === 'top';
  return im.w >= im.h ? { im, wcm: cm, hcm: cm * im.h / im.w, top } : { im, wcm: cm * im.w / im.h, hcm: cm, top };
}
function piece(o) {
  const p = P[o.s], v = viewOf(p, o.view, o.part);
  const k = o.k, w = (o.cm ? o.cm / Math.max(v.wcm, v.hcm) : 1) * v.wcm * k, h = (o.cm ? o.cm / Math.max(v.wcm, v.hcm) : 1) * v.hcm * k;
  const r = o.r || 0, rad = r * Math.PI / 180;
  const bw = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad)), bh = Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad));
  const e = el('div', 'piece ' + (v.top ? 'topv' : 'front') + (o.part == null && (ROUND.has(o.s) || (o.view === 'top' && o.s !== 'carafe-soleil')) ? ' round' : '') + (o.cls ? ' ' + o.cls : ''));
  e.dataset.slug = o.s;
  e.style.width = bw + 'px'; e.style.height = bh + 'px';
  const lift = el('div', 'lift');
  const img = el('img', 'pi');
  img.src = v.im.src; img.alt = p.name; img.draggable = false;
  Object.assign(img.style, { position: 'absolute', left: '50%', top: '50%', width: w + 'px', height: h + 'px', transform: `translate(-50%,-50%) rotate(${r}deg)` });
  lift.appendChild(img);
  if (o.sweep) { const sw = el('div', 'sweep'); sw.style.webkitMaskImage = sw.style.maskImage = `url(${v.im.src})`; Object.assign(sw.style, { left: '50%', top: '50%', width: w + 'px', height: h + 'px', inset: 'auto', transform: 'translate(-50%,-50%)' }); lift.appendChild(sw); }
  e.appendChild(lift);
  e._d = { p, view: o.part != null ? 'main' : (o.view || 'main'), w, h, bw, bh, r, img, x: o.x, y: o.y };
  if (o.x != null) place(e, o.x, o.y);
  return e;
}
function place(e, x, y, s = 1, extraRot) {
  const d = e._d; d.x = x; d.y = y;
  e.style.transform = `translate3d(${x - d.bw / 2}px,${y - d.bh / 2}px,0)` + (s !== 1 ? ` scale(${s})` : '');
  if (extraRot != null) d.img.style.transform = `translate(-50%,-50%) rotate(${d.r + extraRot}deg)`;
}
function drop(e, delay = 0, from = 1.16) {
  e.classList.add('in');
  e.firstChild.animate([{ transform: `scale(${from})`, opacity: 0 }, { opacity: 1, offset: .35 }, { transform: 'scale(.988)', offset: .8 }, { transform: 'scale(1)', opacity: 1 }],
    { duration: 860, delay, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' });
}

/* ───────── hover tag + clicks on pieces (event delegation) ───────── */
const tag = $('#tag');
let tagOn = null;
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const pc = e.target.closest('.piece:not(.noclick), .cell');
  if (pc && pc.dataset.slug && !document.body.classList.contains('card-open')) {
    const p = P[pc.dataset.slug]; tagOn = pc;
    $('b', tag).textContent = p.name; $('span', tag).textContent = money(p.price);
    if (!pc.classList.contains('cell')) tag.classList.add('on');
  }
});
document.addEventListener('pointerout', e => { const pc = e.target.closest('.piece, .cell'); if (pc && pc === tagOn && !pc.contains(e.relatedTarget)) { tag.classList.remove('on'); tagOn = null; } });
document.addEventListener('pointermove', e => { if (tagOn) { tag.style.left = e.clientX + 'px'; tag.style.top = e.clientY + 'px'; } }, { passive: true });
let suppressClick = false;
document.addEventListener('click', e => {
  if (suppressClick) { suppressClick = false; return; }
  const pc = e.target.closest('.piece:not(.noclick), .cell');
  if (pc && pc.dataset.slug) { tag.classList.remove('on'); tagOn = null; openCard(pc.dataset.slug, pc); }
});

/* ───────── views ───────── */
const view = $('#view');
let cur = null;           // { route, destroy, tone }
function makeCtx() {
  const offs = [], rafs = { id: 0 };
  return {
    on(t, type, fn, opt) { t.addEventListener(type, fn, opt); offs.push(() => t.removeEventListener(type, fn, opt)); },
    loop(fn) { let last = performance.now(); const f = now => { const dt = Math.min(50, now - last); last = now; fn(dt / 16.67, now); rafs.id = requestAnimationFrame(f); }; rafs.id = requestAnimationFrame(f); },
    destroy() { cancelAnimationFrame(rafs.id); offs.forEach(f => f()); }
  };
}
const VIEWS = { home: Home, boutique: Shop, maison: About, assiettes: Plates, verrerie: Cabinet, chariots: Salon, bougies: Console, the: Tea, couverts: Drawer };
function parse(h = location.hash) {
  const m = h.replace(/^#\/?/, '').split('/');
  if (m[0] === 'p' && P[m[1]]) return { card: m[1] };
  if (m[0] === 'c' && C[m[1]]) return { route: 'c/' + m[1], view: m[1] };
  if (m[0] === 'boutique' || m[0] === 'maison') return { route: m[0], view: m[0] };
  return { route: '', view: 'home' };
}
function mount(r) {
  if (cur) cur.destroy();
  tag.classList.remove('on'); tagOn = null;
  view.innerHTML = ''; window.scrollTo(0, 0);
  const ctx = makeCtx();
  const v = VIEWS[r.view](view, ctx) || {};
  cur = { route: r.route, view: r.view, destroy: () => { ctx.destroy(); v.destroy && v.destroy(); }, ready: v.ready || Promise.resolve() };
  document.body.dataset.tone = v.tone || 'light';
  $$('.menu [data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === r.view || (a.dataset.nav === 'c' && !!C[r.view])));
  return cur;
}
let busy = false;
async function go(route, opts = {}) {
  const r = parse('#/' + route);
  closePanel();
  if (cur && cur.route === r.route) return;
  if (busy) return; busy = true;
  const title = r.view === 'home' ? 'Vogue Home' : r.view === 'boutique' ? 'La boutique' : r.view === 'maison' ? 'La maison' : C[r.view].universe;
  await curtain(true, title);
  const m = mount(r);
  if (!opts.silent && location.hash !== '#/' + route) history.pushState(null, '', '#/' + route);
  await timeout(m.ready, 1400);
  await curtain(false);
  busy = false;
}

/* the green cloth that unrolls between two universes */
const cur$ = $('#curtain'), cCloth = $('.c-cloth', cur$), cRoll = $('.c-roll', cur$), cTitle = $('.c-title', cur$);
function curtain(down, title) {
  return new Promise(res => {
    const H = innerHeight + 40, dur = down ? 950 : 1000, t0 = performance.now();
    if (down) { cTitle.textContent = title || ''; cur$.classList.add('on'); cur$.classList.remove('titled'); }
    const f = now => {
      const t = clamp((now - t0) / dur, 0, 1), e = ease(t), h = down ? e * H : (1 - e) * H;
      cCloth.style.height = h + 'px'; cRoll.style.top = h + 'px'; cRoll.style.backgroundPosition = `0 ${h * 1.7}px`;
      cRoll.style.height = (58 - 22 * (h / H)) + 'px';
      if (down && t > .55) cur$.classList.add('titled');
      if (!down && t > .2) cur$.classList.remove('titled');
      if (t < 1) requestAnimationFrame(f); else { if (!down) cur$.classList.remove('on'); setTimeout(res, down ? 120 : 0); }
    };
    requestAnimationFrame(f);
  });
}

/* ═════════════════ HOME : the marble table and the green tablecloth ═════════════════ */
function Home(root, ctx) {
  const W = innerWidth, VHh = innerHeight, mob = W < 760;
  const m = clamp(W * .04, 14, 90), clothW = W - 2 * m, k = mob ? clothW / 66 : clothW / 166;
  const cx = W / 2;
  const sec = el('section', 'home'), tbl = el('div', 'table'), cloth = el('div', 'cloth'), roll = el('div', 'roll'), pcs = el('div', 'pieces');
  tbl.style.setProperty('--m', m + 'px');
  const title = el('div', 'home-title', `<p class="eyebrow">Art de table · Décoration · Tanger</p><h1>${'L’art de recevoir'.split(' ').map(w => `<span class="w">${[...w].map(c => `<span class="ch">${c}</span>`).join('')}</span>`).join(' ')}</h1><p class="sub">Une table se compose, pièce par pièce.</p>`);
  const titleY = VHh * .3; title.style.top = titleY + 'px';
  tbl.append(cloth, title, pcs, roll);
  sec.appendChild(tbl); root.appendChild(sec);
  const cue = el('div', 'scroll-cue', '<span>Défilez</span><i></i>'); root.appendChild(cue);

  // ── the table layout, in cm
  const GOLD = [
    { s: 'sous-assiette-perlee', x: 0, y: 0 }, { s: 'assiette-filet-or', x: 0, y: 0 }, { s: 'assiette-creuse-zellige', x: 0, y: 0 },
    { s: 'menagere-doree', part: 0, x: -21, y: 0 }, { s: 'menagere-doree', part: 1, x: 21, y: 0 }, { s: 'menagere-doree', part: 2, x: 25.5, y: 0 },
    { s: 'menagere-doree', part: 3, x: 0, y: -21.5, r: -90 }, { s: 'verres-cristal-taille', view: 'top', x: 23, y: -23 },
    { s: 'serviettes-lin-emeraude', x: -31, y: 2 }];
  const EMER = [
    { s: 'assiette-emeraude', x: 0, y: 0 }, { s: 'assiette-dessert-marbre', x: 0, y: 0 },
    { s: 'couverts-nacre', part: 0, x: -18.5, y: 0 }, { s: 'couverts-nacre', part: 1, x: 18.5, y: 0 }, { s: 'couverts-nacre', part: 2, x: 22.5, y: 0 },
    { s: 'gobelets-ambre', view: 'top', x: 20, y: -22 }, { s: 'ronds-serviette-laiton', x: -26, y: -15, cm: 6 }];
  const TRAY = [{ s: 'plateau-chebka', x: 0, y: 0 }, { s: 'theiere-ciselee', x: -3, y: -3, r: -18 },
    { s: 'verres-the-fes', x: 12, y: 9 }, { s: 'verres-the-fes', x: 14, y: -6 }, { s: 'verres-the-fes', x: 3, y: 15 }];
  const items = []; // {o (cm, absolute), group, order}
  let gid = 0;
  const addGroup = (list, X, Y, rot = 0) => {
    const g = gid++, rad = rot * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    list.forEach((it, i) => items.push({ ...it, x: X + it.x * c - it.y * s, y: Y + it.x * s + it.y * c, r: (it.r || 0) + rot, g, i }));
  };
  let endY;
  if (!mob) {
    const L = -clothW / k / 2 + 27, pitch = 80;
    for (let row = 0; row < 3; row++) {
      addGroup(row % 2 ? EMER : GOLD, L, row * pitch + 34, 90);
      addGroup(row % 2 ? GOLD : EMER, -L, row * pitch + 34, -90);
    }
    addGroup(TRAY, 0, 30);
    addGroup([{ s: 'bougie-marbre-vert', view: 'top', x: -9, y: 0 }, { s: 'bougie-riad', view: 'top', x: 10, y: 6 }], 0, 74);
    addGroup([{ s: 'plat-ovale-medina', x: 0, y: 0, r: 90 }], 0, 118);
    addGroup([{ s: 'carafe-soleil', view: 'top', x: -7, y: 0 }, { s: 'gobelets-ambre', view: 'top', x: 9, y: -5 }, { s: 'gobelets-ambre', view: 'top', x: 10, y: 7 }], 0, 162);
    addGroup([{ s: 'sucrier-medina', x: -9, y: -4 }, { s: 'boite-the-laquee', x: 8, y: 9, r: 78 }], 0, 196);
    addGroup([{ s: 'tasses-cafe-emeraude', x: -8, y: 0, r: 25 }, { s: 'tasses-cafe-emeraude', x: 9, y: 9, r: -150 }], 0, 230);
    endY = 270;
  } else {
    let y = 30;
    const seq = [[GOLD, 44], [TRAY, 52], [EMER, 46], [[{ s: 'bougie-marbre-vert', view: 'top', x: -10, y: 0 }, { s: 'bougie-riad', view: 'top', x: 11, y: 4 }], 30],
      [GOLD, 46], [[{ s: 'plat-ovale-medina', x: 0, y: 0 }], 40], [EMER, 44], [[{ s: 'carafe-soleil', view: 'top', x: -9, y: 0 }, { s: 'gobelets-ambre', view: 'top', x: 6, y: -4 }, { s: 'gobelets-ambre', view: 'top', x: 15, y: 5 }], 30],
      [[{ s: 'sucrier-medina', x: -11, y: 0 }, { s: 'boite-the-laquee', x: 11, y: 2, r: 12 }], 32], [[{ s: 'tasses-cafe-emeraude', x: -9, y: 0, r: 25 }, { s: 'tasses-cafe-emeraude', x: 10, y: 5, r: -150 }], 30]];
    const ext = list => { let a = 1e9, b = -1e9; list.forEach(it => { const p = P[it.s], v = it.part != null ? viewOf(p, null, it.part) : viewOf(p, it.view); const hh = (it.cm || Math.max(v.wcm, v.hcm)) / 2; a = Math.min(a, it.y - hh); b = Math.max(b, it.y + hh); }); return [a, b]; };
    seq.forEach(([list]) => { const [a, b] = ext(list); addGroup(list, list === GOLD ? 4 : 0, y - a); y += b - a + 7; });
    endY = y + 6;
  }
  const top0 = VHh * .66;                    // the first piece starts below the title
  const els = items.map(it => {
    const e = piece({ ...it, k, x: cx + it.x * k, y: top0 + it.y * k });
    e._g = it.g; e._i = it.i; pcs.appendChild(e); return e;
  });
  // the six universes, as place cards
  const uniY = top0 + endY * k + 40;
  const head = el('div', 'home-section', '<p>La maison vous reçoit</p><h2>Six univers à explorer</h2>');
  head.style.top = uniY + 'px'; tbl.appendChild(head);
  const cards = VH.collections.map((c, i) => {
    const pc = el('a', 'placecard', `<small>${String(i + 1).padStart(2, '0')}</small><b>${c.universe}</b><span>${c.name}</span>`);
    pc.href = '#/c/' + c.id;
    const cols = mob ? 2 : 3, col = i % cols, row = Math.floor(i / cols);
    const gx = mob ? clothW / 2 - 8 : Math.min(330, clothW / 3.4);
    pc.style.left = cx + (col - (cols - 1) / 2) * gx + 'px';
    pc.style.top = uniY + 150 + row * (mob ? 104 : 120) + 'px';
    pc.style.rotate = ((i * 37) % 7 - 3) * .5 + 'deg';
    pc.addEventListener('click', e => { e.preventDefault(); go('c/' + c.id); });
    pcs.appendChild(pc); return pc;
  });
  const clothEnd = uniY + 150 + (mob ? 3 : 2) * (mob ? 104 : 120) + 30;
  const foot = el('footer', 'home-foot', `
    <div><p class="k">Le showroom</p><h4>Vogue Home · Tanger</h4><p>Avenue Youssef Ibn Tachfine<br>Résidence Chahbae C · Tanger</p></div>
    <div><p class="k">Horaires</p><p>Lundi au samedi, 10h30 – 20h30<br>Vendredi, pause de 12h30 à 13h30<br>Dimanche, fermé</p></div>
    <div><p class="k">Livraison</p><p>Tanger 20 MAD · Partout au Maroc 35 MAD<br>Paiement à la livraison<br>Emballage cadeau offert</p></div>
    <div class="kiwi"><span>© 2026 Vogue Home Tanger · @voguehome_tangier</span><span>Boutique et stock propulsés par <b>Kiwi</b></span></div>`);
  foot.style.position = 'absolute'; foot.style.left = 0; foot.style.right = 0; foot.style.top = clothEnd + 40 + 'px';
  tbl.appendChild(foot);
  tbl.style.height = clothEnd + 40 + 300 + 'px';
  requestAnimationFrame(() => { tbl.style.height = Math.max(clothEnd + 40 + foot.offsetHeight + 20, clothEnd + VHh * .2) + 'px'; });

  // ── the roll follows the scroll, and pieces are set on the cloth as it passes
  let rollY = 0, introT0 = null, titleOn = false;
  const T0 = mob ? 40 : 56;
  const order = els.map((e, i) => ({ e, y: e._d.y, i })).sort((a, b) => a.y - b.y);
  let next = 0, cardNext = 0;
  const heads = [head];
  const ready = Promise.all(['img/s/marble-tile.webp', 'img/s/linen-tile.webp?v=2'].map(load)).then(() => timeout(Promise.all(els.slice(0, 20).map(e => load(e._d.img.src))), 1500));
  ready.then(() => { introT0 = performance.now(); });
  ctx.loop(() => {
    const vh = innerHeight;
    let target;
    if (introT0 == null) target = 0;
    else {
      const t = clamp((performance.now() - introT0 - 250) / 1900, 0, 1);
      target = Math.max(easeOut(t) * vh * .84, scrollY + vh * .86);
    }
    target = Math.min(target, clothEnd);
    if (target > rollY) rollY = introT0 != null && performance.now() - introT0 < 2300 ? target : lerp(rollY, target, .14);
    cloth.style.height = rollY + 'px';
    const t = T0 * (.6 + .4 * Math.sqrt(1 - rollY / clothEnd));
    roll.style.top = rollY + 'px'; roll.style.setProperty('--t', t + 'px');
    roll.style.backgroundPosition = `0 ${rollY * 1.8}px`;
    roll.style.opacity = rollY > 2 ? 1 : 0;
    if (!titleOn && rollY > titleY + 30) { titleOn = true; title.classList.add('on'); $$('.ch', title).forEach((c, i) => c.style.transitionDelay = (i * 45) + 'ms'); }
    while (next < order.length && order[next].y < rollY - 30) {
      const e = order[next].e; drop(e, e._i * 110); next++;
    }
    heads.forEach(h => { if (!h.classList.contains('in') && h.offsetTop < rollY - 40) h.classList.add('in'); });
    while (cardNext < cards.length && parseFloat(cards[cardNext].style.top) < rollY - 40) {
      const c = cards[cardNext]; c.classList.add('in');
      c.animate([{ transform: 'translate(-50%,-50%) scale(1.15)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 700, delay: (cardNext % 3) * 90, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' });
      cardNext++;
    }
    cue.style.opacity = scrollY > 40 || introT0 == null ? 0 : 1;
  });
  return { tone: 'light', ready, destroy() { cue.remove(); } };
}

/* ═════════════════ ASSIETTES : the Palmer canvas on pale oak ═════════════════ */
function Plates(root, ctx) {
  const vw = innerWidth, vh = innerHeight;
  const k = clamp(vw / 175, 4.6, 8.6), cell = 43 * k;
  const COLS = 8, ROWS = 6, WW = COLS * cell, HH = ROWS * cell;
  const u = el('div', 'uni u-plates'), field = el('div', 'field intro');
  u.appendChild(field); root.appendChild(u);
  u.insertAdjacentHTML('beforeend', `<div class="u-head dark"><p>${C.assiettes.name} · ${VH.products.filter(p => p.col === 'assiettes').length} pièces</p><h1>${C.assiettes.universe}</h1></div>
    <div class="u-hint dark"><span>Glissez pour explorer</span><button data-z="-1" aria-label="Dézoomer">−</button><button data-z="1" aria-label="Zoomer">+</button></div>`);
  const plates = VH.products.filter(p => p.col === 'assiettes').map(p => p.slug);
  const extra = ['tasses-cafe-emeraude', 'verres-the-fes', 'sucrier-medina'];
  const list = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const n = (i * 5 + j * 3 + (j % 2) * 2) % 9;
    const s = n < 6 ? plates[n] : rnd() < .5 ? plates[(i + j) % 6] : extra[n - 6];
    const e = piece({ s, k, r: Math.round(rnd() * 360), x: 0, y: 0 });
    e._wx = (i + .5) * cell + (rnd() - .5) * cell * .3 + (j % 2) * cell * .5;
    e._wy = (j + .5) * cell + (rnd() - .5) * cell * .3;
    e.classList.add('in'); field.appendChild(e); list.push(e);
  }
  let zoom = 1, offX = vw / 2 - WW / 2 + cell, offY = vh / 2 - HH / 2 + cell, vx = 0, vy = 0, drag = null, zTarget = 1, dirty = true;
  const zMin = Math.max(vw / (WW - cell), vh / (HH - cell)) * 1.02, zMax = 1.6;
  zTarget = zoom = Math.max(zMin, 1);
  const render = () => {
    const sx = vw / 2, sy = vh / 2;
    for (const e of list) {
      const x = (mod(e._wx + offX - sx / zoom, WW) - cell) * zoom, y = (mod(e._wy + offY - sy / zoom, HH) - cell) * zoom;
      e.style.transform = `translate3d(${x - e._d.bw / 2 * zoom}px,${y - e._d.bh / 2 * zoom}px,0) scale(${zoom})`;
    }
    u.style.backgroundPosition = `${(offX - sx / zoom) * zoom}px ${(offY - sy / zoom) * zoom}px`;
    u.style.backgroundSize = 1300 * zoom + 'px auto';
  };
  list.forEach(e => { e.style.transformOrigin = '0 0'; });
  // intro: pieces appear from the centre outwards
  render();
  list.forEach(e => {
    const r = e.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - vw / 2, r.top + r.height / 2 - vh / 2);
    e.firstChild.animate([{ opacity: 0, transform: 'scale(1.25)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 900, delay: 150 + d * .55, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' });
  });
  ctx.on(u, 'pointerdown', e => {
    if (e.target.closest('.u-hint')) return;
    drag = { x: e.clientX, y: e.clientY, ox: offX, oy: offY, moved: 0, t: performance.now(), lx: e.clientX, ly: e.clientY };
    u.setPointerCapture(e.pointerId); u.classList.add('drag'); vx = vy = 0;
  });
  ctx.on(u, 'pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    offX = drag.ox + dx / zoom; offY = drag.oy + dy / zoom;
    vx = (e.clientX - drag.lx) / zoom; vy = (e.clientY - drag.ly) / zoom; drag.lx = e.clientX; drag.ly = e.clientY;
    dirty = true;
  });
  const end = e => {
    if (!drag) return;
    u.classList.remove('drag');
    if (drag.moved > 6) suppressClick = true; else { vx = vy = 0; const pc = document.elementFromPoint(e.clientX, e.clientY)?.closest('.piece'); if (pc) { suppressClick = true; openCard(pc.dataset.slug, pc); } }
    drag = null;
  };
  ctx.on(u, 'pointerup', end); ctx.on(u, 'pointercancel', end);
  ctx.on(u, 'wheel', e => { e.preventDefault(); if (e.ctrlKey) { zTarget = clamp(zTarget * (1 - e.deltaY * .01), zMin, zMax); } else { offX -= e.deltaX / zoom; offY -= e.deltaY / zoom; } dirty = true; }, { passive: false });
  $$('[data-z]', u).forEach(b => ctx.on(b, 'click', () => { zTarget = clamp(zTarget * (b.dataset.z > 0 ? 1.25 : .8), zMin, zMax); }));
  ctx.loop(dt => {
    if (!drag && (Math.abs(vx) > .02 || Math.abs(vy) > .02)) { offX += vx * dt; offY += vy * dt; vx *= Math.pow(.93, dt); vy *= Math.pow(.93, dt); dirty = true; }
    if (Math.abs(zTarget - zoom) > .001) { zoom = lerp(zoom, zTarget, .14); dirty = true; }
    if (dirty && !document.body.classList.contains('card-open-freeze')) { render(); dirty = false; }
  });
  return { tone: 'dark', ready: timeout(Promise.all([load('img/s/oak-tile.webp'), ...plates.map(s => load(P[s].img.src))]), 1500) };
}

/* ═════════════════ THÉ & CAFÉ : the low cedar table, turn it ═════════════════ */
function Tea(root, ctx) {
  const vw = innerWidth, vh = innerHeight, D = Math.min(vw * .94, vh * .96), k = D * .97 / 100;
  const u = el('div', 'uni u-tea'), tb = el('div', 'tbl');
  tb.innerHTML = '<img src="img/s/tea.webp" alt="">';
  Object.assign(tb.style, { width: D + 'px', height: D + 'px', marginLeft: -D / 2 + 'px', marginTop: -D / 2 + 'px' });
  u.appendChild(tb); root.appendChild(u);
  u.insertAdjacentHTML('beforeend', `<div class="u-head dark"><p>${C.the.name} · 6 pièces</p><h1>${C.the.universe}</h1></div><div class="u-hint dark"><span>Faites tourner la table</span></div>`);
  const L = [{ s: 'plateau-chebka', x: 0, y: 0 }, { s: 'theiere-ciselee', x: -3, y: -3, r: -15 }, { s: 'verres-the-fes', x: 12, y: 10 }, { s: 'verres-the-fes', x: 14, y: -7 }, { s: 'verres-the-fes', x: 2, y: 15 },
    { s: 'sucrier-medina', x: -29, y: 21 }, { s: 'tasses-cafe-emeraude', x: 28, y: -24, r: 30 }, { s: 'tasses-cafe-emeraude', x: 31, y: 19, r: -60 }, { s: 'boite-the-laquee', x: -27, y: -26, r: -35 }];
  const els = L.map(o => { const e = piece({ ...o, k }); e._cx = o.x * k; e._cy = o.y * k; u.appendChild(e); return e; });
  let ang = -38, va = 0, drag = null;
  const render = () => {
    tb.style.transform = `rotate(${ang}deg)`;
    const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    els.forEach(e => place(e, vw / 2 + e._cx * c - e._cy * s, vh / 2 + e._cx * s + e._cy * c, 1, ang));
  };
  render();
  const t0 = performance.now();
  els.forEach((e, i) => setTimeout(() => drop(e, 0), 500 + i * 120));
  const angAt = e => Math.atan2(e.clientY - vh / 2, e.clientX - vw / 2) * 180 / Math.PI;
  ctx.on(u, 'pointerdown', e => { drag = { a: angAt(e), moved: 0, x: e.clientX, y: e.clientY }; u.setPointerCapture(e.pointerId); u.classList.add('drag'); va = 0; });
  ctx.on(u, 'pointermove', e => {
    if (!drag) return;
    let d = angAt(e) - drag.a; if (d > 180) d -= 360; if (d < -180) d += 360;
    ang += d; va = d; drag.a = angAt(e); drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
  });
  const end = e => { if (!drag) return; u.classList.remove('drag'); if (drag.moved > 6) suppressClick = true; else { va = 0; const pc = document.elementFromPoint(e.clientX, e.clientY)?.closest('.piece'); if (pc) { suppressClick = true; openCard(pc.dataset.slug, pc); } } drag = null; };
  ctx.on(u, 'pointerup', end); ctx.on(u, 'pointercancel', end);
  ctx.on(u, 'wheel', e => { e.preventDefault(); va += e.deltaY * .02; }, { passive: false });
  ctx.loop(dt => {
    const intro = clamp((performance.now() - t0) / 1600, 0, 1);
    if (intro < 1) { ang = -38 * (1 - easeOut(intro)); }
    else if (!drag) { ang += va * dt; va *= Math.pow(.94, dt); }
    render();
  });
  return { tone: 'dark', ready: timeout(load('img/s/tea.webp'), 1500) };
}

/* ═════════════════ COUVERTS & LINGE : the drawer slides open ═════════════════ */
function Drawer(root, ctx) {
  const vw = innerWidth, vh = innerHeight;
  const H = Math.min(vh * .9, vw * .94 / .667), W = H * .667, k = W * .9 / 56;
  const u = el('div', 'uni u-drawer'), d = el('div', 'drw');
  d.innerHTML = '<img src="img/s/drawer.webp" alt="">';
  Object.assign(d.style, { width: W + 'px', height: H + 'px', marginLeft: -W / 2 + 'px', marginTop: -H / 2 + 'px' });
  u.appendChild(d); root.appendChild(u);
  u.insertAdjacentHTML('beforeend', `<div class="u-head"><p>${C.couverts.name} · 6 pièces</p><h1>${C.couverts.universe}</h1></div>`);
  const L = [{ s: 'menagere-doree', x: -15, y: -22 }, { s: 'couverts-nacre', x: 1, y: -22 }, { s: 'chemin-jacquard', x: 18, y: -20, cm: 30, r: 4 },
    { s: 'nappe-ivoire-brodee', x: -9, y: 19, cm: 31, r: -3 }, { s: 'serviettes-lin-emeraude', x: 16, y: 13, r: 5 },
    { s: 'ronds-serviette-laiton', x: 12, y: 33, cm: 6 }, { s: 'ronds-serviette-laiton', x: 19.5, y: 31, cm: 6 }, { s: 'ronds-serviette-laiton', x: 23, y: 37.5, cm: 6 }];
  const els = L.map(o => { const e = piece({ ...o, k, x: W / 2 + o.x * k, y: H / 2 + o.y * k }); d.appendChild(e); return e; });
  d.animate([{ transform: `translateY(${-H * 1.05}px)` }, { transform: 'translateY(12px)', offset: .82 }, { transform: 'translateY(0)' }], { duration: 1500, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'backwards', delay: 100 });
  els.forEach((e, i) => { e.classList.add('in'); e.firstChild.animate([{ transform: 'translateY(-14px)' }, { transform: 'translateY(0)' }], { duration: 700, delay: 1250 + i * 50, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' }); });
  return { tone: 'light', ready: timeout(load('img/s/drawer.webp'), 1500) };
}

/* ═════════════════ BOUGIES : the console by candlelight ═════════════════ */
function Console(root, ctx) {
  const vw = innerWidth, vh = innerHeight;
  const u = el('div', 'uni u-console'), wall = el('div', 'wall');
  const WW = Math.max(vw, vh * 1.55);
  wall.style.width = WW + 'px';
  wall.innerHTML = '<img src="img/s/console.webp" alt="">';
  const dark = el('div', 'dark'), glow = el('div', 'glow');
  u.appendChild(wall); root.appendChild(u);
  root.insertAdjacentHTML('beforeend', `<div class="u-head"><p>${C.bougies.name} · 6 pièces</p><h1>${C.bougies.universe}</h1></div><div class="u-hint"><span>${fine ? 'Promenez la lumière' : 'Glissez le long de la console'}</span></div>`);
  // cover-fit the photo to find the console top edge
  const iw = VH.scenes.console.w, ih = VH.scenes.console.h, sc = Math.max(WW / iw, vh / ih), offY = (vh - ih * sc) / 2;
  const base = offY + .805 * ih * sc;
  const k = Math.min(vh * .4 / 32, WW * .86 / 118);
  const L = ['bougie-marbre-vert', 'bougie-nuit-ambre', 'diffuseur-cedre', 'bougie-riad', 'cloche-fleur-oranger', 'coffret-trois-nuits'];
  const widths = L.map(s => { const v = viewOf(P[s]); return v.wcm * k; });
  const gap = (WW * .86 - widths.reduce((a, b) => a + b, 0)) / (L.length - 1);
  let x = WW * .07;
  const els = L.map((s, i) => {
    const v = viewOf(P[s]), w = v.wcm * k, h = v.hcm * k;
    const e = piece({ s, k, x: x + w / 2, y: base - h / 2 + 2 });
    const sh = el('div', 'floorshadow'); Object.assign(sh.style, { left: x + w / 2 + 'px', top: base + 'px', width: w * 1.15 + 'px', height: Math.max(10, w * .12) + 'px', position: 'absolute', zIndex: 1 });
    wall.append(sh, e); x += w + gap; return e;
  });
  wall.append(dark, glow);
  let lx = WW * .5, ly = base - vh * .2, tx = lx, ty = ly;
  ctx.on(u, 'pointermove', e => { const r = wall.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; }, { passive: true });
  els.forEach((e, i) => { e.classList.add('in'); e.firstChild.animate([{ opacity: 0, transform: 'translateY(-24px)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 500 + i * 140, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' }); });
  const t0 = performance.now();
  ctx.loop(() => {
    const t = (performance.now() - t0) / 1000;
    if (!fine) { const r = u.scrollLeft; tx = r + vw / 2; ty = base - vh * .22; }
    lx = lerp(lx, tx, .12); ly = lerp(ly, ty, .12);
    const fl = 1 + Math.sin(t * 7.3) * .012 + Math.sin(t * 13.1) * .008;
    dark.style.setProperty('--lx', lx + 'px'); dark.style.setProperty('--ly', ly + 'px');
    dark.style.background = `radial-gradient(circle at ${lx}px ${ly}px, rgba(0,0,0,0) 0, rgba(0,0,0,.05) ${130 * fl}px, rgba(0,0,0,.6) ${420 * fl}px, rgba(0,0,0,.8) ${900 * fl}px)`;
    glow.style.left = lx + 'px'; glow.style.top = ly + 'px';
  });
  return { tone: 'light', ready: timeout(load('img/s/console.webp'), 1500) };
}

/* ═════════════════ CHARIOTS : the salon, they roll in one by one ═════════════════ */
function Salon(root, ctx) {
  const vw = innerWidth, vh = innerHeight, mob = vw < 760;
  const u = el('section', 'uni scrolling u-salon'), st = el('div', 'sticky'), room = el('div', 'room');
  room.innerHTML = '<img src="img/s/salon.webp" alt="">';
  st.appendChild(room); u.appendChild(st); root.appendChild(u);
  const iw = VH.scenes.salon.w, ih = VH.scenes.salon.h;
  const sc = Math.max(vw * 1.14 / iw, vh / ih), RW = iw * sc, RH = ih * sc, offY = (vh - RH) / 2;
  Object.assign(room.style, { width: RW + 'px', height: RH + 'px', top: offY + 'px' });
  const floor = Math.min(offY + RH * (mob ? .9 : .925), vh * (mob ? .8 : .86));
  const L = VH.products.filter(p => p.col === 'chariots');
  const k = (mob ? vw * .82 : Math.min(vw * .36, vh * .62 * 1.15)) / 88;
  const els = L.map((p, i) => {
    const v = viewOf(p), w = v.wcm * k, h = v.hcm * k;
    const e = piece({ s: p.slug, k, x: 0, y: 0 });
    e._w = w; e._h = h;
    const sh = el('div', 'floorshadow'); sh.style.width = w * 1.05 + 'px'; sh.style.height = '30px'; e._sh = sh;
    st.append(sh, e); e.classList.add('in'); return e;
  });
  const plac = el('div', 'placard'); st.appendChild(plac);
  Object.assign(plac.style, mob ? { left: '20px', top: (offY + RH * .14) + 'px' } : { left: clamp(vw * .06, 20, 90) + 'px', top: (vh * .2) + 'px' });
  const dots = el('div', 'dots', L.map(() => '<i></i>').join('') + '<span></span>');
  Object.assign(dots.style, { left: '50%', transform: 'translateX(-50%)', bottom: '34px' }); st.appendChild(dots);
  st.insertAdjacentHTML('beforeend', `<div class="u-head dark" style="position:absolute"><p>${C.chariots.name} · 6 pièces</p><h1>${C.chariots.universe}</h1></div><div class="u-hint dark" style="position:absolute"><span>Défilez</span></div>`);
  let f = -.9, last = -1;
  const setPlac = i => {
    const p = L[i];
    plac.style.opacity = 0;
    setTimeout(() => { plac.innerHTML = `<p>Chariot ${String(i + 1).padStart(2, '0')} / 0${L.length}</p><h2>${p.name}</h2><span>${p.sub} · ${money(p.price)}</span>`; plac.style.opacity = 1; }, 220);
    $$('i', dots).forEach((d, j) => d.classList.toggle('on', j === i));
  };
  ctx.loop(dt => {
    const max = u.offsetHeight - vh, pr = clamp(scrollY / Math.max(1, max), 0, 1);
    const target = -.9 + pr * (L.length - 1 + .9);
    const prev = f; f = lerp(f, target, .085);
    const vel = (f - prev) / Math.max(dt, .3);
    room.style.transform = `translate3d(${-(RW - vw) * clamp((f + .9) / (L.length - .1), 0, 1)}px,0,0)`;
    els.forEach((e, i) => {
      const d = i - f, x = vw / 2 + d * (mob ? vw * .95 : vw * .62), wob = clamp(-vel * 60, -2.2, 2.2), bob = Math.abs(Math.sin(f * Math.PI * 3)) * Math.min(2, Math.abs(vel) * 90);
      e.style.transform = `translate3d(${x - e._d.bw / 2}px,${floor - e._h - bob}px,0) rotate(${wob}deg)`;
      e.style.transformOrigin = '50% 100%';
      e._sh.style.left = x + 'px'; e._sh.style.top = floor - 4 + 'px'; e._sh.style.opacity = clamp(1 - Math.abs(d) * .6, 0, 1);
    });
    const near = clamp(Math.round(f), 0, L.length - 1);
    if (near !== last) { last = near; setPlac(near); }
  });
  return { tone: 'dark', ready: timeout(load('img/s/salon.webp'), 1500) };
}

/* ═════════════════ VERRERIE : inside the walnut cabinet ═════════════════ */
function Cabinet(root, ctx) {
  const vw = innerWidth, vh = innerHeight, mob = vw < 760;
  const L = VH.products.filter(p => p.col === 'verrerie');
  const u = el('section', 'uni scrolling u-cabinet'), st = el('div', 'sticky');
  const inside = el('div', 'inside'), track = el('div', 'track'), whole = el('div', 'whole');
  whole.innerHTML = '<div class="bgblur"></div><img src="img/s/cabinet.webp" alt="">';
  st.append(inside, track, el('div', 'post l'), el('div', 'post r'), el('div', 'glass'), whole);
  u.appendChild(st); root.appendChild(u);
  st.insertAdjacentHTML('beforeend', `<div class="u-head" style="position:absolute;z-index:10"><p>${C.verrerie.name} · 6 pièces</p><h1>${C.verrerie.universe}</h1></div><div class="u-hint" style="position:absolute;z-index:8"><span>Défilez dans la vitrine</span></div>`);
  const pitch = vh * (mob ? .8 : .66), startY = vh * .62;
  u.style.height = (vh * 1.6 + L.length * pitch + vh * .6) + 'px';
  const els = L.map((p, i) => {
    const v = viewOf(p), hpx = clamp(p.cm * vh * .021, vh * .3, vh * (mob ? .4 : .6)), k = Math.min(hpx / v.hcm, vw * (mob ? .6 : .34) / v.wcm);
    const side = i % 2 ? 1 : -1, x = vw / 2 + side * (mob ? vw * .12 : vw * .16), y = startY + i * pitch;
    const e = piece({ s: p.slug, k, x, y, sweep: true });
    e.classList.add('in'); track.appendChild(e);
    const lb = el('div', 'label' + (side < 0 ? '' : ' r'), `<p>${String(i + 1).padStart(2, '0')} · ${p.sub}</p><h2>${p.name}</h2><span>${money(p.price)}</span>`);
    Object.assign(lb.style, side < 0 ? { left: (mob ? vw * .5 : vw * .56) + 'px', top: y - 40 + 'px' } : { right: (mob ? vw * .5 : vw * .56) + 'px', top: y - 40 + 'px' });
    if (mob) { lb.style.top = y + v.hcm * k / 2 + 10 + 'px'; Object.assign(lb.style, side < 0 ? { left: '28px' } : { right: '28px' }); }
    track.appendChild(lb);
    return e;
  });
  // where the velvet sits in the full cabinet photo, to zoom into it
  const cb = VH.scenes.cabinet, vb = cb.velvet;
  const img = $('img', whole);
  let fit = 1;
  const measure = () => { const dh = vh, dw = dh * cb.w / cb.h; fit = Math.max(vw / ((vb[2] - vb[0]) * dw), vh / ((vb[3] - vb[1]) * dh)) * 1.04; img.style.transformOrigin = `${(vb[0] + vb[2]) / 2 * 100}% ${(vb[1] + vb[3]) / 2 * 100}%`; };
  measure();
  let sY = 0;
  const head = $('.u-head', st);
  ctx.loop(() => {
    sY = lerp(sY, scrollY, .16);
    head.style.opacity = clamp(1 - (sY - vh * .7) / (vh * .25), 0, 1);
    const a = clamp(sY / (vh * .95), 0, 1), z = Math.pow(fit, easeOut(a) * 1.0);
    img.style.transform = `scale(${z})`;
    whole.style.opacity = clamp(1 - (a - .72) / .28, 0, 1);
    whole.style.visibility = a >= 1 ? 'hidden' : 'visible';
    const ty = -Math.max(0, sY - vh * .6);
    track.style.transform = `translate3d(0,${ty}px,0)`;
    inside.style.backgroundPosition = `0 ${ty * .85}px`;
  });
  return { tone: 'light', ready: timeout(Promise.all([load('img/s/cabinet.webp'), load('img/s/velvet-tile.webp')]), 1500) };
}

/* ═════════════════ BOUTIQUE : every piece ═════════════════ */
function Shop(root, ctx) {
  const s = el('section', 'shop');
  s.innerHTML = `<div class="shop-head"><h1>La boutique<small>${VH.products.length} pièces</small></h1><div class="pills"><button class="on" data-f="">Tout</button>${VH.collections.map(c => `<button data-f="${c.id}">${c.name}</button>`).join('')}</div></div><div class="grid"></div>`;
  const g = $('.grid', s);
  VH.products.forEach((p, i) => {
    const c = el('div', 'cell'); c.dataset.slug = p.slug; c.dataset.col = p.col;
    c.innerHTML = `<div class="ph"><img class="${p.angle === 'top' ? 'topv' : 'front'}" src="${p.img.src}" alt="${p.name}" loading="lazy"></div><div class="meta"><div><b>${p.name}</b><small>${C[p.col].name}</small></div><span class="pr">${money(p.price)}</span></div>`;
    c.classList.add('pop'); c.style.animationDelay = Math.min(i, 12) * 40 + 'ms';
    g.appendChild(c);
  });
  $$('.pills button', s).forEach(b => ctx.on(b, 'click', () => {
    $$('.pills button', s).forEach(x => x.classList.toggle('on', x === b));
    let n = 0;
    $$('.cell', g).forEach(c => { const show = !b.dataset.f || c.dataset.col === b.dataset.f; c.classList.toggle('hide', !show); c.classList.remove('pop'); if (show) { void c.offsetWidth; c.classList.add('pop'); c.style.animationDelay = Math.min(n++, 12) * 40 + 'ms'; } });
  }));
  root.appendChild(s);
  return { tone: 'dark', ready: load('img/s/marble-tile.webp') };
}

/* ═════════════════ LA MAISON ═════════════════ */
function About(root) {
  const s = el('section', 'about');
  const H = { 1: '10h30 – 20h30', 2: '10h30 – 20h30', 3: '10h30 – 20h30', 4: '10h30 – 20h30', 5: '10h30 – 12h30 · 13h30 – 20h30', 6: '10h30 – 20h30', 0: 'Fermé' };
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'], today = new Date().getDay();
  s.innerHTML = `<div class="a-grid"><div>
      <p class="k">La maison</p><h1>Vogue Home,<br>Tanger</h1>
      <p class="lede">Une adresse pour celles et ceux qui reçoivent. Porcelaine, cristal, linge brodé, bougies et objets de caractère, choisis un par un pour composer des tables qui se souviennent.</p>
      <p class="body">Au showroom de l’avenue Youssef Ibn Tachfine, plus de trois mille pièces attendent d’être touchées, comparées, assemblées. L’équipe vous aide à composer un service, une table de fête ou un cadeau, et chaque pièce part emballée à la main.</p>
      <p class="body">Les grandes maisons européennes y côtoient l’artisanat marocain, le zellige, la chebka, le laiton ciselé, pour une table à la fois d’ici et d’ailleurs.</p>
    </div><div class="info">
      <h3>Le showroom</h3><address>Avenue Youssef Ibn Tachfine<br>Résidence Chahbae C · Tanger<br>06 61 50 74 62</address>
      <ul class="hours">${[1, 2, 3, 4, 5, 6, 0].map(d => `<li class="${d === today ? 'today' : ''}"><span>${days[d]}</span><span>${H[d]}</span></li>`).join('')}</ul>
      <div class="facts"><div><b>20 MAD</b>livraison à Tanger</div><div><b>35 MAD</b>partout au Maroc</div><div><b>Offert</b>emballage cadeau</div><div><b>À la livraison</b>paiement</div></div>
    </div></div>`;
  // a few pieces set along the foot of the page, clear of the text
  const strip = el('div', 'a-strip');
  [['tasses-cafe-emeraude', 120, -30], ['sous-assiette-perlee', 190, 0], ['bougie-marbre-vert', 130, 0], ['verres-the-fes', 70, 0]].forEach(([sl, sz, r]) => {
    const p = P[sl], im = (sl === 'bougie-marbre-vert' || sl === 'verres-the-fes') && p.top ? p.top : p.img, d = el('img', 'deco');
    d.src = im.src; d.alt = ''; Object.assign(d.style, { width: sz + 'px', transform: `rotate(${r}deg)` });
    strip.appendChild(d);
  });
  s.appendChild(strip);
  root.appendChild(s);
  return { tone: 'light', ready: load('img/s/linen-tile.webp?v=2') };
}

/* ═════════════════ the product card (Palmer-style half panel) ═════════════════ */
const card = $('#card'), cardImg = $('#cardImg'), thumbs = $('#cardThumbs'), info = $('#cardInfo'), fly = $('#fly');
let open = null; // { slug, src, pushed, srcEl }
function openCard(slug, srcEl) {
  const p = P[slug]; if (!p || open) return;
  const fromView = srcEl && srcEl._d ? srcEl._d.view : 'main';
  const views = [];
  const first = fromView === 'top' && p.top ? p.top : p.img;
  views.push({ im: first, top: first === p.top || p.angle === 'top' });
  const other = first === p.top ? p.img : p.top;
  if (other) views.push({ im: other, top: other === p.top || p.angle === 'top' });
  views.push({ im: p.img, top: p.angle === 'top', z: 2.2, o: '38% 42%' }, { im: p.img, top: p.angle === 'top', z: 2.8, o: '62% 62%' });
  thumbs.innerHTML = views.map((v, i) => `<button class="${i ? '' : 'on'}" data-i="${i}" style="transition-delay:${.5 + i * .06}s"><img src="${v.im.src}" alt="" style="${v.z ? `transform:scale(${v.z});transform-origin:${v.o}` : ''}"></button>`).join('');
  const setView = i => { const v = views[i]; cardImg.src = v.im.src; cardImg.className = v.top ? 'topv' : 'front'; cardImg.style.transformOrigin = v.o || '50% 50%'; cardImg.style.transform = v.z ? `scale(${v.z})` : 'none'; $$('button', thumbs).forEach((b, j) => b.classList.toggle('on', j === i)); };
  $$('button', thumbs).forEach(b => b.onclick = () => setView(+b.dataset.i));
  setView(0);
  const inCol = cur && cur.view === p.col;
  let qty = 1;
  info.innerHTML = `<p class="k">${C[p.col].name} · ${C[p.col].universe}</p><h2>${p.name}</h2><p class="sub">${p.sub}</p>
    <p class="price">${money(p.price).replace(' MAD', '')}<small>MAD</small></p><p class="desc">${p.desc}</p>
    <p class="dims">Dimension principale ${String(p.cm).replace('.', ',')} cm</p>
    <div class="buy"><div class="qty"><button data-q="-1" aria-label="Moins">−</button><span>1</span><button data-q="1" aria-label="Plus">+</button></div>
      <button class="btn solid" id="addBtn">Ajouter à la sélection</button>
      ${inCol ? '' : `<button class="btn line" id="exploreBtn">Explorer ${C[p.col].name.toLowerCase()} →</button>`}</div>
    <div class="serv"><div><b>Livraison</b>Tanger 20 MAD, partout au Maroc 35 MAD</div><div><b>Paiement</b>À la livraison</div><div><b>Cadeau</b>Emballage offert, carte écrite à la main</div><div><b>Showroom</b>Retrait possible, avenue Youssef Ibn Tachfine</div></div>`;
  $$('[data-q]', info).forEach(b => b.onclick = () => { qty = clamp(qty + +b.dataset.q, 1, 20); $('.qty span', info).textContent = qty; });
  $('#addBtn').onclick = () => { addToCart(slug, qty); flyToBag(); };
  const ex = $('#exploreBtn'); if (ex) ex.onclick = () => { closeCard(false, () => go('c/' + p.col)); };
  $('.card-scroll', card).scrollTop = 0;
  const pushed = location.hash !== '#/p/' + slug;
  if (pushed) history.pushState({ card: 1 }, '', '#/p/' + slug);
  open = { slug, pushed, srcEl: srcEl && srcEl._d ? srcEl : null };
  document.body.classList.add('card-open');
  card.setAttribute('aria-hidden', 'false');
  if (open.srcEl) flight(open.srcEl, true);
}
function rectOfPiece(e) {
  const d = e._d, r = e.getBoundingClientRect();
  const s = r.width / d.bw;   // the piece may be scaled (zoom) or lifted
  const tr = getComputedStyle(d.img).transform;
  let rot = d.r;
  if (tr && tr !== 'none') { const m = new DOMMatrix(tr); rot = Math.atan2(m.b, m.a) * 180 / Math.PI; }
  return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: d.w * s, h: d.h * s, rot };
}
function flight(srcEl, out, done) {
  const d = srcEl._d, a = rectOfPiece(srcEl);
  cardImg.classList.add('hidden');
  const b0 = cardImg.getBoundingClientRect();
  if (!b0.width || cardImg.style.transform !== 'none' || cardImg.src.indexOf(d.img.getAttribute('src')) < 0) { cardImg.classList.remove('hidden'); d.img.style.visibility = out ? 'hidden' : ''; done && done(); return; }
  const c = document.createElement('img'); c.src = d.img.src; c.className = srcEl.classList.contains('topv') ? 'topv' : 'front';
  Object.assign(c.style, { width: a.w + 'px', height: a.h + 'px', transformOrigin: '50% 50%', filter: getComputedStyle(srcEl).filter });
  fly.appendChild(c);
  d.img.style.visibility = 'hidden';
  const A = `translate(${a.cx - a.w / 2}px,${a.cy - a.h / 2}px) rotate(${a.rot}deg) scale(1)`;
  let rot0 = a.rot % 360; if (rot0 > 180) rot0 -= 360; if (rot0 < -180) rot0 += 360;
  const B = `translate(${b0.left + b0.width / 2 - a.w / 2}px,${b0.top + b0.height / 2 - a.h / 2}px) rotate(0deg) scale(${b0.width / a.w})`;
  const Am = `translate(${a.cx - a.w / 2}px,${a.cy - a.h / 2}px) rotate(${rot0}deg) scale(1)`;
  const anim = c.animate(out ? [{ transform: Am }, { transform: B }] : [{ transform: B }, { transform: Am }], { duration: out ? 950 : 800, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
  anim.onfinish = () => {
    if (out) cardImg.classList.remove('hidden'); else d.img.style.visibility = '';
    c.remove(); done && done();
  };
  if (!out) cardImg.classList.add('hidden');
}
function closeCard(fromHistory, then) {
  if (!open) return;
  const o = open; open = null;
  const finish = () => { document.body.classList.remove('card-open'); card.setAttribute('aria-hidden', 'true'); };
  const src = o.srcEl && document.contains(o.srcEl) ? o.srcEl : null;
  if (src) {
    const r = src.getBoundingClientRect();
    const onScreen = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    if (onScreen) { flight(src, false); } else src._d.img.style.visibility = '';
  }
  finish();
  if (!fromHistory) {
    if (o.pushed) { ignoreNextHash = true; history.back(); }
    else history.replaceState(null, '', '#/' + (cur ? cur.route : ''));
  }
  then && setTimeout(then, 350);
}
let ignoreNextHash = false;
$('#cardX').onclick = () => closeCard(false);
$('#scrim').onclick = () => closeCard(false);
addEventListener('keydown', e => { if (e.key === 'Escape') { if (open) closeCard(false); else if (document.body.classList.contains('cart-open')) toggleCart(false); else closePanel(); } });

/* ───────── routing ───────── */
addEventListener('popstate', () => route());
function route() {
  if (ignoreNextHash) { ignoreNextHash = false; return; }
  const r = parse();
  if (r.card) {
    if (!open) {
      if (!cur) mount(parse('#/c/' + P[r.card].col));
      openCard(r.card, null); open.pushed = false;
    }
    return;
  }
  if (open) closeCard(true);
  if (!cur) { mount(r); return; }
  if (cur.route !== r.route) go(r.route, { silent: true });
}
$$('a[href^="#/"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const h = a.getAttribute('href').slice(2); go(h); }));

/* collections panel */
const panel = $('#collPanel'), collBtn = $('#collBtn');
$('#collList').innerHTML = VH.collections.map(c => {
  const p = VH.products.find(q => q.col === c.id && (c.id !== 'couverts' || q.slug === 'menagere-doree'));
  return `<li><a href="#/c/${c.id}" data-c="${c.id}"><div class="ph"><img src="${(p.top || p.img).src}" alt=""></div><b>${c.name}</b><span>${c.universe}</span></a></li>`;
}).join('');
$$('#collList a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go('c/' + a.dataset.c); }));
function closePanel() { panel.classList.remove('open'); collBtn.setAttribute('aria-expanded', 'false'); collBtn.classList.remove('on'); }
collBtn.onclick = () => { const o = !panel.classList.contains('open'); panel.classList.toggle('open', o); collBtn.setAttribute('aria-expanded', o); };
document.addEventListener('pointerdown', e => { if (panel.classList.contains('open') && !panel.contains(e.target) && e.target !== collBtn) closePanel(); });

/* ───────── cart ───────── */
let cart = [];
try { cart = JSON.parse(localStorage.getItem('vh2cart') || '[]').filter(l => P[l.slug]); } catch (e) { cart = []; }
let zone = 'tanger';
const saveCart = () => { try { localStorage.setItem('vh2cart', JSON.stringify(cart)); } catch (e) { } };
function addToCart(slug, q) { const l = cart.find(x => x.slug === slug); if (l) l.q += q; else cart.push({ slug, q }); saveCart(); renderCart(); toast(`${P[slug].name} · ajouté à votre sélection`); }
function renderCart() {
  const n = cart.reduce((a, l) => a + l.q, 0); $('#bagCount').textContent = n;
  const body = $('#cartBody'), foot = $('#cartFoot');
  if (!cart.length) { body.innerHTML = '<p class="empty">Votre sélection est vide.</p>'; foot.innerHTML = ''; return; }
  body.innerHTML = cart.map(l => { const p = P[l.slug]; return `<div class="line"><img src="${(p.top || p.img).src}" alt=""><div><b>${p.name}</b><small>${p.sub}</small><div class="q"><button data-s="${l.slug}" data-d="-1">−</button><span>${l.q}</span><button data-s="${l.slug}" data-d="1">+</button></div></div><span>${money(p.price * l.q)}</span></div>`; }).join('');
  const sub = cart.reduce((a, l) => a + P[l.slug].price * l.q, 0), ship = zone === 'tanger' ? 20 : 35;
  foot.innerHTML = `<div class="seg"><button data-z="tanger" class="${zone === 'tanger' ? 'on' : ''}">Tanger · 20 MAD</button><button data-z="maroc" class="${zone === 'maroc' ? 'on' : ''}">Autres villes · 35 MAD</button></div>
    <div class="tot"><span>Sous-total</span><span>${money(sub)}</span></div><div class="tot"><span>Livraison</span><span>${money(ship)}</span></div>
    <div class="tot big"><span>Total</span><span>${money(sub + ship)}</span></div><button class="btn solid" id="orderBtn">Commander · paiement à la livraison</button>`;
  $$('[data-d]', body).forEach(b => b.onclick = () => { const l = cart.find(x => x.slug === b.dataset.s); l.q += +b.dataset.d; if (l.q <= 0) cart = cart.filter(x => x !== l); saveCart(); renderCart(); });
  $$('[data-z]', foot).forEach(b => b.onclick = () => { zone = b.dataset.z; renderCart(); });
  $('#orderBtn').onclick = () => toast('Démo : la commande serait envoyée au showroom Vogue Home.');
}
function toggleCart(o) { document.body.classList.toggle('cart-open', o); }
$('#bagBtn').onclick = () => toggleCart(true);
$('#cartClose').onclick = () => toggleCart(false);
$('#cartScrim').onclick = () => toggleCart(false);
function flyToBag() {
  const a = cardImg.getBoundingClientRect(), b = $('#bagBtn b').getBoundingClientRect();
  const c = cardImg.cloneNode(); c.removeAttribute('id'); c.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;z-index:99;pointer-events:none;transform:none`;
  document.body.appendChild(c);
  c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.06)`, opacity: .6 }], { duration: 850, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' }).onfinish = () => { c.remove(); const bb = $('#bagBtn'); bb.classList.remove('bump'); void bb.offsetWidth; bb.classList.add('bump'); };
}
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }

/* ───────── resize : rebuild the current universe when the width changes ───────── */
let lastW = innerWidth, lastH = innerHeight, rT;
addEventListener('resize', () => {
  clearTimeout(rT);
  rT = setTimeout(() => {
    const wChanged = Math.abs(innerWidth - lastW) > 40, hChanged = Math.abs(innerHeight - lastH) > innerHeight * .2;
    if (!cur || !(wChanged || (hChanged && cur.view !== 'home'))) return;
    lastW = innerWidth; lastH = innerHeight;
    const keep = scrollY; mount({ route: cur.route, view: cur.view }); if (cur.view === 'boutique' || cur.view === 'maison') scrollTo(0, keep);
  }, 250);
});

renderCart();
route();
// warm the cache for every universe once the first one is up
setTimeout(() => { Object.values(VH.scenes).forEach(s => load(s.src)); VH.products.forEach(p => load(p.img.src)); }, 2500);
})();
