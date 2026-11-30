/* Vogue Home · extras
   Four things found on Awwwards sites and made for a Tangier tableware shop:
   1. the showroom, open or closed, on Tanger time (Latente's live clock)
   2. an opt-in sound: porcelain, crystal and brass answer when a piece opens (Dirty Hands' "Sound")
   3. « Dresser la table »: set a real table, at real scale, and send it to the shop (nobody in the trade does this)
   4. « Idées cadeaux »: three questions, three pieces (Buly's diagnostic, for the shop's gift trade)
   Loaded before app.js; everything waits for app.js to say it is ready. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, D = RM ? .001 : 1;
const WA = 'https://wa.me/212661507462?text=';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const firstHash = location.hash;
let A;   // app.js handle
addEventListener('vh:ready', () => { A = window.VHapp; init(); }, { once: true });

function init() {
  shopClock();
  sound();
  overlays();
  const r = route(firstHash);
  if (r) setTimeout(() => openOverlay(r, { push: false }), 60);   // after app.js has settled its own hash
}

/* ───────── 1 · the showroom on Tanger time ───────── */
// Morocco keeps UTC+0 all year since 20 September 2026, so Tanger time is UTC; browsers with older zone data would be an hour out.
const HOURS = { 0: [], 1: [[630, 1230]], 2: [[630, 1230]], 3: [[630, 1230]], 4: [[630, 1230]], 5: [[630, 750], [810, 1230]], 6: [[630, 1230]] };
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const hm = x => `${Math.floor(x / 60)}h${String(x % 60).padStart(2, '0')}`;
function shopState(now = new Date()) {
  const d = now.getUTCDay(), m = now.getUTCHours() * 60 + now.getUTCMinutes();
  for (const [a, b] of HOURS[d]) if (m >= a && m < b) return { open: true, line: `Ouvert · jusqu’à ${hm(b)}`, short: 'Ouvert' };
  const later = HOURS[d].find(([a]) => a > m);
  if (later) return { open: false, line: (HOURS[d].some(([, b]) => b <= m) ? 'Pause · reprise à ' : 'Fermé · ouvre à ') + hm(later[0]), short: 'Fermé' };
  for (let i = 1; i <= 7; i++) { const dd = (d + i) % 7; if (HOURS[dd].length) return { open: false, line: `Fermé · ouvre ${i === 1 ? 'demain' : DAYS[dd]} à ${hm(HOURS[dd][0][0])}`, short: 'Fermé' }; }
}
function shopClock() {
  const a = document.createElement('a');
  a.id = 'shop'; a.href = '#/maison';
  a.innerHTML = '<i class="dot" aria-hidden="true"></i><span class="l1"></span><span class="l2"></span>';
  $('#nav').appendChild(a);
  a.addEventListener('click', e => { e.preventDefault(); A.openMaison(); });
  const tick = () => {
    const s = shopState(), n = new Date();
    a.classList.toggle('open', s.open);
    $('.l1', a).textContent = s.line;
    $('.l2', a).textContent = `Tanger ${String(n.getUTCHours()).padStart(2, '0')}:${String(n.getUTCMinutes()).padStart(2, '0')}`;
    a.setAttribute('aria-label', `Le showroom : ${s.line}. Il est ${$('.l2', a).textContent.replace('Tanger ', '')} à Tanger.`);
  };
  tick(); setInterval(tick, 15000);
}
window.VHshop = shopState;   // for tests

/* ───────── 2 · sound, off until asked for ───────── */
let ctx = null, soundOn = false;
try { soundOn = localStorage.getItem('vhSound') === '1'; } catch (e) { }
const ac = () => { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
function ring(parts, { gain = .16, decay = 1, pan = 0 } = {}) {   // a struck object: a few sine partials, each dying at its own rate
  if (!soundOn) return;
  const c = ac(), t = c.currentTime + .005, out = c.createGain(); out.gain.value = gain;
  let node = out; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); out.connect(p); node = p; }
  node.connect(c.destination);
  for (const [f, a, d] of parts) {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + d * decay);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + d * decay + .05);
  }
}
function thud({ gain = .22, pan = 0 } = {}) {   // linen, wax, wood: a soft knock, filtered noise
  if (!soundOn) return;
  const c = ac(), t = c.currentTime + .005, n = Math.floor(c.sampleRate * .12), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = gain;
  s.connect(f); f.connect(g);
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(c.destination); } else g.connect(c.destination);
  s.start(t);
}
function material(p) {
  const s = p.slug, k = p.col;
  if (/nappe|serviettes|chemin|boite|bougie-nuit|bougie-trois|coffret|diffuseur|travertin|marbre-vert/.test(s)) return 'soft';
  if (k === 'verrerie' || k === 'baobab' || /verres|cristal|perle|cloche/.test(s)) return 'crystal';
  if (k === 'assiettes' || /tasses|coupelles|riad/.test(s)) return 'porcelain';
  return 'metal';   // théières, plateaux, couverts, chariots, laiton, argent
}
function strike(slug, { gain = 1, pan = 0 } = {}) {
  const p = A.P[slug]; if (!p) return;
  const size = clamp(A.F[slug]?.cm || p.cm, 6, 60), pitch = Math.sqrt(20 / size), m = material(p);
  if (m === 'porcelain') ring([[2350 * pitch, 1, .55], [2350 * pitch * 2.32, .45, .32], [2350 * pitch * 4.1, .18, .2]], { gain: .14 * gain, pan });
  else if (m === 'crystal') ring([[2900 * pitch, 1, 1.7], [2900 * pitch * 1.0045, .8, 1.7], [2900 * pitch * 2.71, .3, .8], [2900 * pitch * 5.2, .12, .4]], { gain: .1 * gain, pan });
  else if (m === 'metal') ring([[1250 * pitch, 1, 1.3], [1250 * pitch * 2.76, .55, .9], [1250 * pitch * 5.4, .28, .5], [1250 * pitch * 8.9, .12, .3]], { gain: .09 * gain, pan });
  else thud({ gain: .25 * gain, pan });
}
let lastCheers = 0;
function cheers() {   // two glasses touch: the selection grew (once, however many pieces arrive together)
  if (Date.now() - lastCheers < 600) return; lastCheers = Date.now();
  ring([[3100, 1, 1.4], [3114, .7, 1.4], [8400, .2, .3]], { gain: .08, pan: -.2 });
  setTimeout(() => ring([[3350, 1, 1.6], [3366, .7, 1.6], [9000, .2, .3]], { gain: .08, pan: .2 }), 85);
}
function sound() {
  const b = document.createElement('button');
  b.id = 'snd'; b.type = 'button';
  b.innerHTML = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="tx"></span>';
  document.body.appendChild(b);
  const sync = () => { b.setAttribute('aria-pressed', soundOn); b.classList.toggle('on', soundOn); $('.tx', b).textContent = soundOn ? 'son' : 'son coupé'; b.setAttribute('aria-label', soundOn ? 'Couper le son' : 'Activer le son'); };
  b.onclick = () => { soundOn = !soundOn; try { localStorage.setItem('vhSound', soundOn ? '1' : '0'); } catch (e) { } sync(); if (soundOn) ring([[2900, 1, 1.4], [2913, .8, 1.4], [7850, .2, .4]], { gain: .09 }); };
  sync();
  addEventListener('vh:open', e => strike(e.detail.slug));
  addEventListener('vh:add', cheers);
}

/* ───────── overlays: the table and the gift finder share a frame ───────── */
let ov = null;   // { name, el, pushed }
const ROUTES = { table: '#/table', cadeau: '#/cadeau' };
const route = h => { const m = (h || '').replace(/^#\/?/, '').split('/')[0]; return ROUTES[m] ? m : null; };
function overlays() {
  $$('[data-go="table"],[data-go="cadeau"]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); A.closeGroups(); openOverlay(b.dataset.go); }));
  addEventListener('keydown', e => { if (ov && e.key === 'Escape') { e.stopImmediatePropagation(); closeOverlay(); } }, true);
  addEventListener('popstate', () => { const r = route(location.hash); if (ov && r !== ov.name) closeOverlay({ fromHistory: true }); else if (!ov && r) openOverlay(r, { push: false }); });
}
function frame(name, label) {
  const el = document.createElement('section');
  el.className = 'ov'; el.id = 'ov-' + name; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label);
  el.innerHTML = `<button class="ov-x" type="button" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.3" fill="none"/></svg></button>`;
  document.body.appendChild(el);
  $('.ov-x', el).onclick = () => closeOverlay();
  return el;
}
function openOverlay(name, { push = true } = {}) {
  if (ov) { if (ov.name === name) return; closeOverlay({ quiet: true }); }
  if (A.open) A.closeFocus('swap');
  A.hideCursor();
  const el = name === 'table' ? buildTable() : buildGift();
  ov = { name, el, pushed: false };
  if (push && location.hash !== ROUTES[name]) { history.pushState({ ov: 1 }, '', ROUTES[name]); ov.pushed = true; }
  else history.replaceState(history.state, '', ROUTES[name]);
  document.body.classList.add('ov-open');
  gsap.fromTo(el, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: .9 * D, ease: 'expo.inOut' });
  el._enter?.();
  setTimeout(() => $('.ov-x', el)?.focus({ preventScroll: true }), 50);
}
function closeOverlay({ fromHistory = false, quiet = false } = {}) {
  if (!ov) return;
  const o = ov; ov = null;
  if (!fromHistory && !quiet) { if (o.pushed) history.back(); else history.replaceState(null, '', A.isGrid ? '#/boutique' : '#/'); }
  document.body.classList.remove('ov-open');
  if (quiet || RM) { o.el.remove(); return; }
  gsap.to(o.el, { clipPath: 'inset(0 0 100% 0)', duration: .7, ease: 'expo.inOut', onComplete: () => o.el.remove() });
}
function splitWords(el) {   // each word in a mask, ready to rise
  el.innerHTML = el.textContent.split(' ').map(w => `<span class="w"><span class="c">${w}</span></span>`).join(' ');
  return $$('.c', el);
}

/* ───────── 3 · « Dresser la table » ───────── */
// every top-view piece knows its place at a setting; the table is drawn in centimetres and shown at real scale
const ROLE = {
  'sous-assiette-perlee': 'charger', 'sous-assiette-laiton': 'charger',
  'assiette-filet-or': 'plate', 'assiette-emeraude': 'plate', 'assiette-dentelle-or': 'plate',
  'assiette-creuse-zellige': 'bowl', 'assiette-creuse-emeraude': 'bowl', 'assiette-dessert-marbre': 'dessert',
  'assiette-pain-filet-or': 'bread', 'couteaux-beurre-nacre': 'butter',
  'verres-cristal-taille': 'glass', 'gobelets-ambre': 'glass', 'verres-the-fes': 'glass', 'verres-the-emeraude': 'glass',
  'tasses-cafe-emeraude': 'cup', 'coupelles-porcelaine-or': 'cup',
  'menagere-doree': 'cutlery', 'menagere-argent-perlee': 'cutlery', 'couverts-nacre': 'cutlery', 'couverts-poisson-argent': 'cutlery',
  'porte-couteaux-laiton': 'rest', 'serviettes-lin-emeraude': 'napkin', 'ronds-serviette-laiton': 'ring',
  'chemin-jacquard': 'runner',
  'plat-ovale-medina': 'centre', 'plat-rond-chebka': 'centre', 'saladier-emeraude-or': 'centre', 'plateau-chebka': 'centre', 'plateau-laiton-martele': 'centre',
  'theiere-ciselee': 'centre', 'theiere-argent-lisse': 'centre', 'cafetiere-argent': 'centre', 'sucrier-medina': 'centre', 'boite-the-laquee': 'centre',
  'bruleparfum-vermeil': 'centre', 'carafe-soleil': 'centre', 'bougie-marbre-vert': 'centre', 'bougie-riad': 'centre',
  'pelle-tarte-vermeil': 'centre', 'couverts-salade-vermeil': 'centre',
};
const MAX = { charger: 1, plate: 1, bowl: 1, dessert: 1, bread: 1, butter: 1, glass: 2, cup: 1, cutlery: 2, rest: 1, napkin: 1, ring: 1, runner: 1, centre: 9 };
const LAYER = { runner: 0, napkin: 1, charger: 1, plate: 2, bread: 2, cutlery: 2, rest: 3, ring: 3, bowl: 3, dessert: 4, butter: 4, glass: 4, cup: 4, centre: 5 };
// where each role sits at a place setting, in cm: x to the diner's right, y in from the table edge
const SLOT = { charger: [0, 21], plate: [0, 21], bowl: [0, 21], dessert: [0, 21], bread: [-19, 39], butter: [-19, 39], glass: [[16, 39], [26, 34]],
  cup: [27, 24], cutlery: [[22, 21], [28, 21]], rest: [22, 36], napkin: [-23, 21], ring: [-23, 21] };
const PER_SEAT = r => r !== 'centre' && r !== 'runner';
const GROUPS = [
  ['Assiettes', ['charger', 'plate', 'bowl', 'dessert', 'bread']],
  ['Verres et tasses', ['glass', 'cup']],
  ['Couverts', ['cutlery', 'butter', 'rest']],
  ['Linge', ['napkin', 'ring', 'runner']],
  ['Centre de table', ['centre']],
];
const SURFACES = [
  { id: 'chene', name: 'Chêne clair', img: 'img/s/oak-tile.webp', cm: 162 },
  { id: 'marbre', name: 'Marbre', img: 'img/s/marble-tile.webp', cm: 120 },
  { id: 'nappe', name: 'Nappe ivoire brodée', img: 'img/s/linen-ivory.webp', cm: 32, slug: 'nappe-ivoire-brodee' },
];
const START = { seats: 4, surface: 'nappe', picks: ['sous-assiette-laiton', 'assiette-filet-or', 'assiette-creuse-zellige', 'verres-cristal-taille', 'menagere-doree', 'serviettes-lin-emeraude', 'ronds-serviette-laiton', 'plat-ovale-medina', 'carafe-soleil', 'bougie-marbre-vert'] };
let T = null;   // { seats, surface, picks: [slug…] }
try { T = JSON.parse(localStorage.getItem('vhTable') || 'null'); } catch (e) { }
if (!T || !Array.isArray(T.picks)) T = JSON.parse(JSON.stringify(START));
const saveT = () => { try { localStorage.setItem('vhTable', JSON.stringify(T)); } catch (e) { } };
const packOf = p => /coffret de 6|lot de 6|pour 6|6 tasses|24 pièces/i.test(p.sub) || /menagere|couverts-|couteaux-beurre/.test(p.slug) ? 6 : 1;
function qtyOf(slug) {
  const p = A.P[slug], r = ROLE[slug] || 'surface';
  if (!PER_SEAT(r) || r === 'surface') return { n: 1, label: '' };
  const pack = packOf(p);
  if (pack > 1) { const n = Math.ceil(T.seats / pack); return { n, label: n === 1 ? 'coffret pour 6' : `${n} coffrets de 6` }; }
  return { n: T.seats, label: `${T.seats} × ${A.money(p.price)}` };
}
function lines() {
  const out = T.picks.filter(s => A.P[s]).map(s => ({ slug: s, ...qtyOf(s) }));
  const surf = SURFACES.find(x => x.id === T.surface);
  if (surf?.slug) out.push({ slug: surf.slug, n: 1, label: '' });
  return out.map(l => ({ ...l, sum: A.P[l.slug].price * l.n }));
}
function dims(n) { return { L: n <= 2 ? 110 : (n / 2) * 72 + 26, W: 104 }; }

function buildTable() {
  const el = frame('table', 'Dresser la table');
  el.insertAdjacentHTML('beforeend', `
    <header class="tb-h"><p class="k">Composer</p><h2 class="h">Dressez votre table</h2>
      <p class="sub">Chaque pièce posée à sa vraie taille. Choisissez, la table se dresse, le showroom prépare.</p>
      <div class="ctl"><div class="seg seats" role="group" aria-label="Convives">${[2, 4, 6, 8].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}<span class="lb">convives</span></div>
      <div class="seg surf" role="group" aria-label="La table">${SURFACES.map(s => `<button type="button" data-s="${s.id}" title="${s.name}"><i style="background-image:url(${s.img})"></i><span>${s.name}</span></button>`).join('')}</div></div>
    </header>
    <div class="tb-stage"><div class="tb-rot"><div class="tb-table"></div></div></div>
    <aside class="tb-tray" aria-label="Les pièces">${GROUPS.map(([g, roles]) => `<h3>${g}</h3><div class="tb-list">${Object.keys(ROLE).filter(s => roles.includes(ROLE[s]) && A.P[s]).map(s => `<button type="button" class="tb-it" data-s="${s}"><span class="th"><img alt="" src="${A.F[s].src}"></span><span class="nm">${A.P[s].name}</span><span class="pr"></span><span class="ck" aria-hidden="true"></span></button>`).join('')}</div>`).join('')}
      <button type="button" class="tb-clear">vider la table</button></aside>
    <footer class="tb-bar"><p class="sum"><b class="tot"></b><span class="cnt"></span></p>
      <div class="bt"><button type="button" class="sb dark r tb-add"><span class="t" data-label="${innerWidth <= 760 ? 'tout ajouter' : 'tout ajouter à la sélection'}"></span><span class="ic" aria-hidden="true">+</span></button><a class="sb light r tb-wa" target="_blank" rel="noopener"><span class="t" data-label="${innerWidth <= 760 ? 'envoyer au showroom' : 'envoyer ma table au showroom'}"></span><span class="ic" aria-hidden="true">→</span></a></div></footer>`);
  A.rollAll(el);
  $$('.tb-it .th img', el).forEach(im => A.place(im, im.closest('.tb-it').dataset.s, .78));
  const table = $('.tb-table', el), stage = $('.tb-stage', el), rot = $('.tb-rot', el);
  let k = 1, vertical = false;

  function fit() {   // px per cm so the whole table fits the stage; on a tall stage the table turns upright
    const { L, W } = dims(T.seats), sw = stage.clientWidth - 40, sh = stage.clientHeight - 40;
    vertical = sh > sw * 1.15;
    k = vertical ? Math.min(sw / W, sh / L) : Math.min(sw / L, sh / W);
    table.style.width = L * k + 'px'; table.style.height = W * k + 'px';
    rot.style.width = (vertical ? W : L) * k + 'px'; rot.style.height = (vertical ? L : W) * k + 'px';
    table.style.rotate = vertical ? '90deg' : '0deg';
    table.style.left = vertical ? ((W - L) * k / 2) + 'px' : '0px'; table.style.top = vertical ? ((L - W) * k / 2) + 'px' : '0px';
    const s = SURFACES.find(x => x.id === T.surface);
    table.style.backgroundImage = `url(${s.img})`; table.style.backgroundSize = `${s.cm * k}px auto`;
    table.dataset.surface = s.id;
  }
  function pieceEl(slug, cx, cy, rotDeg, layer) {   // centred on (cx, cy) cm, at real size
    const f = A.F[slug], m = Math.max(f.w, f.h), long = f.cm * k * (1 + 2 * (f.pad || 0));
    const w = long * f.w / m, h = long * f.h / m;
    const d = document.createElement('div');
    d.className = 'tb-pc'; d.dataset.s = slug;
    d.style.cssText = `left:${cx * k - w / 2}px;top:${cy * k - h / 2}px;width:${w}px;height:${h}px;rotate:${rotDeg}deg;z-index:${layer}`;
    d.innerHTML = `<img alt="" src="${f.src}">`;
    d.title = A.P[slug].name + ' · retirer';
    d.onclick = () => toggle(slug);
    return d;
  }
  function layout({ animate = false, only = null } = {}) {
    fit();
    table.innerHTML = '';
    const { L, W } = dims(T.seats), per = T.seats / 2, made = [];
    const byRole = {};
    T.picks.forEach(s => { const r = ROLE[s]; if (r) (byRole[r] ||= []).push(s); });
    for (let side = 0; side < 2; side++) for (let i = 0; i < per; i++) {   // seats facing each other
      const sx = (i + .5) * L / per, seat = [];
      for (const [r, list] of Object.entries(byRole)) {
        if (!PER_SEAT(r)) continue;
        list.forEach((s, j) => {
          let [x, y] = Array.isArray(SLOT[r][0]) ? SLOT[r][j] || SLOT[r][0] : SLOT[r];
          const cx = side ? sx - x : sx + x, cy = side ? W - y : y;
          seat.push(pieceEl(s, cx, cy, side ? 180 : 0, LAYER[r]));
        });
      }
      made.push(seat);
    }
    const centre = (byRole.centre || []);
    if (byRole.runner) made.push([pieceEl(byRole.runner[0], L / 2, W / 2, 90, LAYER.runner)]);
    if (centre.length) {   // the centre pieces share the middle line, biggest in the middle
      const sizes = centre.map(s => A.F[s].cm), gap = 6, total = sizes.reduce((a, b) => a + b, 0) + gap * (centre.length - 1);
      const order = centre.map((s, i) => [s, sizes[i]]).sort((a, b) => b[1] - a[1]);
      const row = []; order.forEach(([s], i) => (i % 2 ? row.push(s) : row.unshift(s)));
      let x = L / 2 - Math.min(total, L - 20) / 2; const squeeze = Math.min(1, (L - 20) / total);
      made.push(row.map(s => { const c = A.F[s].cm * squeeze; const pc = pieceEl(s, x + c / 2, W / 2, 0, LAYER.centre); x += c + gap * squeeze; return pc; }));
    }
    made.flat().forEach(d => table.appendChild(d));
    if (animate && !RM) {
      const seats = made.map(g => g.filter(d => !only || d.dataset.s === only).map(d => d.firstChild)).filter(g => g.length);
      seats.forEach((g, i) => {
        gsap.fromTo(g, { y: -18, scale: 1.14, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .55, ease: 'power3.out', stagger: .06, delay: (only ? 0 : .5) + i * (only ? .07 : .14),
          onStart: () => { if (soundOn) strike(g[0].parentElement.dataset.s, { gain: .5, pan: (i / Math.max(1, seats.length - 1)) - .5 }); } });
      });
    }
    sync();
  }
  function sync() {
    $$('.seats [data-n]', el).forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === T.seats));
    $$('.surf [data-s]', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.s === T.surface));
    $$('.tb-it', el).forEach(b => { const s = b.dataset.s, on = T.picks.includes(s); b.setAttribute('aria-pressed', on); const q = qtyOf(s); $('.pr', b).textContent = q.label ? `${q.label}` : A.money(A.P[s].price); });
    const ls = lines(), tot = ls.reduce((a, l) => a + l.sum, 0);
    $('.tot', el).textContent = A.money(tot);
    $('.cnt', el).textContent = `${T.seats} convives · ${ls.length} pièce${ls.length > 1 ? 's' : ''}`;
    const msg = `Bonjour, voici la table que j’ai dressée sur votre site, pour ${T.seats} convives :\n` +
      ls.map(l => `· ${A.P[l.slug].name}${l.n > 1 || PER_SEAT(ROLE[l.slug] || '') ? ` × ${l.n}${packOf(A.P[l.slug]) > 1 ? ' coffret' + (l.n > 1 ? 's' : '') : ''}` : ''} : ${A.money(l.sum)}`).join('\n') +
      `\nTotal : ${A.money(tot)}.\nPouvez-vous me la préparer ?`;
    $('.tb-wa', el).href = WA + encodeURIComponent(msg);
    $('.tb-add', el).disabled = !ls.length;
    saveT();
  }
  function toggle(slug) {
    const r = ROLE[slug];
    if (T.picks.includes(slug)) { T.picks = T.picks.filter(s => s !== slug); lift(slug); return; }
    const same = T.picks.filter(s => ROLE[s] === r);
    if (same.length >= MAX[r]) T.picks = T.picks.filter(s => s !== same[0]);
    T.picks.push(slug);
    layout({ animate: true, only: slug });
  }
  function lift(slug) {
    const gone = $$(`.tb-pc[data-s="${slug}"] img`, table);
    if (RM || !gone.length) { layout(); return; }
    gsap.to(gone, { y: -14, scale: 1.08, opacity: 0, duration: .35, ease: 'power2.in', stagger: .02, onComplete: () => layout() });
    sync();
  }
  $$('.tb-it', el).forEach(b => b.onclick = () => toggle(b.dataset.s));
  $$('.seats [data-n]', el).forEach(b => b.onclick = () => { if (T.seats === +b.dataset.n) return; T.seats = +b.dataset.n; layout({ animate: true }); });
  $$('.surf [data-s]', el).forEach(b => b.onclick = () => { T.surface = b.dataset.s; fit(); sync(); if (!RM) gsap.fromTo(table, { filter: 'brightness(1.12)' }, { filter: 'brightness(1)', duration: .6 }); });
  $('.tb-clear', el).onclick = () => { const all = $$('.tb-pc img', table); T.picks = []; if (RM || !all.length) layout(); else gsap.to(all, { y: -12, opacity: 0, duration: .3, stagger: .008, onComplete: () => layout() }); sync(); };
  $('.tb-add', el).onclick = () => { lines().forEach(l => A.addToCart(l.slug, l.n)); A.toast('Votre table est dans la sélection'); };
  const ro = new ResizeObserver(() => layout()); ro.observe(stage);
  el._enter = () => {
    const words = splitWords($('.h', el));
    if (!RM) { gsap.from(words, { yPercent: 110, duration: .9, ease: 'power4.out', stagger: .05, delay: .45 });
      gsap.from([$('.k', el), $('.sub', el), $('.ctl', el), $('.tb-tray', el), $('.tb-bar', el)], { y: 20, opacity: 0, duration: .7, ease: 'power3.out', stagger: .06, delay: .55 });
      gsap.from(rot, { scale: .96, opacity: 0, duration: .9, ease: 'power3.out', delay: .35, clearProps: 'transform' }); }   // the wrapper, so GSAP never touches the table's own rotate
    requestAnimationFrame(() => layout({ animate: true }));
  };
  return el;
}

/* ───────── 4 · « Idées cadeaux » ───────── */
const QS = [
  { q: 'C’est pour qui ?', k: 'who', o: [['maman', 'Une maman'], ['maries', 'Des jeunes mariés'], ['amie', 'Une amie qui reçoit'], ['hote', 'Un hôte, pour le remercier'], ['moi', 'Pour moi']] },
  { q: 'Pour quelle occasion ?', k: 'when', o: [['mariage', 'Un mariage'], ['aid', 'L’Aïd'], ['maison', 'Une crémaillère'], ['anniv', 'Un anniversaire'], ['plaisir', 'Juste pour faire plaisir']] },
  { q: 'Quel budget ?', k: 'budget', o: [['500', 'Moins de 500 MAD'], ['1000', '500 à 1 000 MAD'], ['2500', '1 000 à 2 500 MAD'], ['max', 'Sans compter']] },
];
const W8 = {
  who: { maman: { the: 3, bougies: 2, assiettes: 2, baobab: 2, couverts: 1 }, maries: { assiettes: 3, verrerie: 3, couverts: 3, chariots: 2, the: 1 },
    amie: { verrerie: 3, bougies: 3, baobab: 3, the: 1 }, hote: { bougies: 3, baobab: 2, the: 2, verrerie: 1 }, moi: { baobab: 2, chariots: 2, verrerie: 1, bougies: 1, the: 1, assiettes: 1, couverts: 1 } },
  when: { mariage: { couverts: 2, assiettes: 2, verrerie: 2, chariots: 2 }, aid: { the: 3, assiettes: 1, couverts: 1 }, maison: { bougies: 2, baobab: 2, verrerie: 1, chariots: 1 },
    anniv: { baobab: 2, bougies: 2, verrerie: 1 }, plaisir: { bougies: 1, the: 1, baobab: 1 } },
};
const RANGE = { 500: [0, 500], 1000: [500, 1000], 2500: [1000, 2500], max: [0, 1e9] };
const WHO_TXT = { maman: 'une maman', maries: 'des jeunes mariés', amie: 'une amie qui reçoit', hote: 'un hôte', moi: 'vous' };
const WHEN_TXT = { mariage: 'pour un mariage', aid: 'pour l’Aïd', maison: 'pour une crémaillère', anniv: 'pour un anniversaire', plaisir: 'pour le plaisir' };
function suggest(ans, round = 0) {
  const [lo, hi] = RANGE[ans.budget];
  let pool = Object.values(A.P).filter(p => p.price >= lo && p.price <= hi && p.slug !== 'nappe-ivoire-brodee');
  if (pool.length < 3) pool = Object.values(A.P).sort((a, b) => Math.abs(a.price - hi) - Math.abs(b.price - hi)).slice(0, 12);
  const seed = s => { let h = 2166136261 ^ round; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295; };
  const score = p => (W8.who[ans.who][p.col] || 0) + (W8.when[ans.when][p.col] || 0) + seed(p.slug) * 1.6;
  const ranked = pool.map(p => [p, score(p)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const out = [], cols = new Set();
  for (const p of ranked) { if (out.length === 3) break; if (!cols.has(p.col)) { out.push(p); cols.add(p.col); } }
  for (const p of ranked) { if (out.length === 3) break; if (!out.includes(p)) out.push(p); }
  return out;
}
function buildGift() {
  const el = frame('cadeau', 'Idées cadeaux');
  el.insertAdjacentHTML('beforeend', `<div class="gf"><header class="gf-h"><p class="k">Idées cadeaux</p><p class="st"></p></header><div class="gf-body"></div></div>`);
  const body = $('.gf-body', el), st = $('.st', el), ans = {};
  let round = 0;
  function ask(i) {
    const Q = QS[i]; st.textContent = `${i + 1} / ${QS.length}`;
    body.innerHTML = `<h2 class="q">${Q.q}</h2><div class="opts">${Q.o.map(([v, t]) => `<button type="button" class="opt" data-v="${v}"><span class="n">${String(Q.o.findIndex(o => o[0] === v) + 1).padStart(2, '0')}</span><span class="t">${t}</span><span class="ar" aria-hidden="true">→</span></button>`).join('')}</div>
      ${i ? '<button type="button" class="back">← question précédente</button>' : ''}`;
    const words = splitWords($('.q', body));
    if (!RM) { gsap.from(words, { yPercent: 110, duration: .8, ease: 'power4.out', stagger: .05, delay: i ? .05 : .5 });
      gsap.from($$('.opt', body), { y: 24, opacity: 0, duration: .6, ease: 'power3.out', stagger: .06, delay: i ? .2 : .65 }); }
    $$('.opt', body).forEach(b => b.onclick = () => { ans[Q.k] = b.dataset.v; out(() => i + 1 < QS.length ? ask(i + 1) : result()); });
    $('.back', body)?.addEventListener('click', () => out(() => ask(i - 1)));
    if (i) { const q = $('.q', body); q.tabIndex = -1; q.focus({ preventScroll: true }); }   // keyboard users land on the new question, not on a lost button
  }
  function out(next) { if (RM) return next(); gsap.to(body.children, { y: -20, opacity: 0, duration: .3, ease: 'power2.in', stagger: .03, onComplete: next }); }
  function result() {
    const ps = suggest(ans, round); st.textContent = 'Nos trois idées';
    const msg = `Bonjour, je cherche un cadeau pour ${WHO_TXT[ans.who]}, ${WHEN_TXT[ans.when]}, budget ${QS[2].o.find(o => o[0] === ans.budget)[1].toLowerCase()}.\nVotre site me propose :\n` + ps.map(p => `· ${p.name} (${A.money(p.price)})`).join('\n') + '\nQu’en pensez-vous ?';
    body.innerHTML = `<h2 class="q r">Pour ${WHO_TXT[ans.who]}, ${WHEN_TXT[ans.when]}</h2>
      <div class="gf-cards">${ps.map(p => `<article class="gf-card"><button type="button" class="sq" data-s="${p.slug}" aria-label="Voir ${p.name}"><img alt="" src="${A.F[p.slug].src}"></button>
        <div class="in"><p class="su">${p.sub}</p><h3>${p.name}</h3><p class="pr">${A.money(p.price)}</p>
        <button type="button" class="sb dark r add" data-s="${p.slug}"><span class="t" data-label="ajouter"></span><span class="ic" aria-hidden="true">+</span></button></div></article>`).join('')}</div>
      <p class="note">Emballage cadeau offert, carte écrite à la main. Livraison à Tanger 20 MAD, partout au Maroc 35 MAD.</p>
      <div class="gf-end"><a class="sb light r" target="_blank" rel="noopener" href="${WA + encodeURIComponent(msg)}"><span class="t" data-label="demander conseil sur WhatsApp"></span><span class="ic" aria-hidden="true">→</span></a>
        <button type="button" class="again">trois autres idées</button><button type="button" class="restart">recommencer</button></div>`;
    A.rollAll(body);
    $$('.gf-card .sq img', body).forEach(im => A.place(im, im.parentElement.dataset.s, .72));
    $$('.gf-card .sq', body).forEach(b => b.onclick = () => { const s = b.dataset.s; closeOverlay(); setTimeout(() => A.focusOn(s), RM ? 0 : 700); });
    $$('.gf-card .add', body).forEach(b => b.onclick = () => A.addToCart(b.dataset.s, 1));
    $('.again', body).onclick = () => { round++; out(result); };
    $('.restart', body).onclick = () => { round = 0; out(() => ask(0)); };
    if (!RM) { gsap.from(splitWords($('.q', body)), { yPercent: 110, duration: .8, ease: 'power4.out', stagger: .04 });
      gsap.from($$('.gf-card', body), { y: 40, opacity: 0, duration: .8, ease: 'power3.out', stagger: .1, delay: .15 });
      gsap.from($$('.gf-card .sq img', body), { scale: 0, duration: .7, ease: 'back.out(1.7)', stagger: .1, delay: .35, clearProps: 'transform' });
      gsap.from([$('.note', body), $('.gf-end', body)], { opacity: 0, y: 14, duration: .6, stagger: .08, delay: .6 }); }
  }
  el._enter = () => ask(0);
  return el;
}
})();
