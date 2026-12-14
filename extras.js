/* Vogue Home · extras
   Three things found on Awwwards sites and made for a Tangier tableware shop:
   1. the showroom, open or closed, on Tanger time (Latente's live clock)
   2. « Dresser la table »: set a real table, at real scale, and send it to the shop (nobody in the trade does this)
   3. « Idées cadeaux »: the occasion, the budget, three pieces or a bon d'achat (Buly's diagnostic, for the shop's gift trade)
   Loaded before app.js; everything waits for app.js to say it is ready. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, D = RM ? .001 : 1;
const WA = 'https://wa.me/212661507462?text=';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const U = window.VHurl;   // the addresses (url.js)
const firstParts = U.parts();   // read before app.js settles its own address at boot
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
let A;   // app.js handle
addEventListener('vh:ready', () => { A = window.VHapp; init(); }, { once: true });

function init() {
  // the opening-hours line under the logo is gone (owner, 1 Dec): the hours stay in « La maison »; shopClock() is kept for later
  overlays();
  const r = route(firstParts);
  if (r) setTimeout(() => openOverlay(r, { push: false, arg: routeArg(firstParts) }), 60);   // after app.js has settled its own hash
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
  a.id = 'shop'; a.href = U.href('maison');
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

/* ───────── overlays: the table and the gift finder share a frame ───────── */
let ov = null;   // { name, el, pushed }
const ROUTES = { table: U.href('table'), cadeau: U.href('cadeau'), baobab: U.href('baobab') };   // table/<id>/ and baobab/<piece>/ open one, then the address keeps the overlay alone
const routeArg = m => m[1] || null;   // m: an address's parts, U.parts()
const route = m => ROUTES[m[0]] ? m[0] : null;
const home = () => U.href(A.isGrid ? 'boutique' : '');
function overlays() {
  $$('[data-go="table"],[data-go="cadeau"],[data-go="baobab"]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); A.closeGroups(); openOverlay(b.dataset.go); }));
  window.VHopen = (name, arg) => openOverlay(name, { arg });
  window.VHcloseOverlay = () => { if (ov) closeOverlay(); };
  addEventListener('keydown', e => { if (ov && e.key === 'Escape') { e.stopImmediatePropagation(); closeOverlay(); } }, true);
  addEventListener('popstate', () => { const m = U.parts(), r = route(m); if (ov && r !== ov.name) { if (r) openOverlay(r, { push: false, arg: routeArg(m) }); else closeOverlay({ fromHistory: true }); } else if (!ov && r) openOverlay(r, { push: false, arg: routeArg(m) }); });   // Back from one overlay to another opens it
}
function frame(name, label) {
  const el = document.createElement('section');
  el.className = 'ov'; el.id = 'ov-' + name; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label);
  el.innerHTML = `<button class="ov-x" type="button" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.3" fill="none"/></svg></button>`;
  document.body.appendChild(el);
  $('.ov-x', el).onclick = () => closeOverlay();
  return el;
}
function openOverlay(name, { push = true, arg = null } = {}) {
  if (ov) { if (ov.name === name) return; closeOverlay({ quiet: true }); }
  if (A.open) A.closeFocus('swap');
  A.hideCursor();
  const el = name === 'table' ? buildTable() : name === 'cadeau' ? buildGift()
    : window.VHov[name]({ frame, splitWords, A, close: then => { closeOverlay({ quiet: true }); history.replaceState(null, '', home()); then?.(); } });
  ov = { name, el, pushed: false };
  if (push && !U.is(ROUTES[name])) { history.pushState({ ov: 1 }, '', ROUTES[name]); ov.pushed = true; }
  else history.replaceState(history.state, '', ROUTES[name]);
  document.body.classList.add('ov-open');
  gsap.fromTo(el, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: .9 * D, ease: 'expo.inOut' });
  el._enter?.(arg);
  setTimeout(() => $('.ov-x', el)?.focus({ preventScroll: true }), 50);
}
function closeOverlay({ fromHistory = false, quiet = false } = {}) {
  if (!ov) return;
  const o = ov; ov = null;
  if (!fromHistory && !quiet) { if (o.pushed) history.back(); else history.replaceState(null, '', home()); }
  document.body.classList.remove('ov-open');
  if (quiet || RM) { o.el.remove(); return; }
  gsap.to(o.el, { clipPath: 'inset(0 0 100% 0)', duration: .7, ease: 'expo.inOut', onComplete: () => o.el.remove() });
}
function splitWords(el) {   // each word in a mask, ready to rise
  el.innerHTML = el.textContent.split(' ').map(w => `<span class="w"><span class="c">${w}</span></span>`).join(' ');
  return $$('.c', el);
}

/* ───────── 2 · « Dresser la table » ───────── */
// every top-view piece knows its place at a setting; the table is drawn in centimetres and shown at real scale
const ROLE = {
  'assiette-or-brossee': 'charger', 'assiette-verre-tressee': 'charger',
  'assiette-fleur-noire': 'plate', 'assiette-celadon': 'plate', 'assiette-rayures-noires': 'plate', 'assiette-blanche-filet-or': 'plate', 'assiettes-carrees-geometrie': 'plate',
  'assiette-celadon-petite': 'dessert', 'assiette-dessert-blanche-or': 'dessert',
  'tasse-celadon': 'cup', 'tasse-cafe-celadon': 'cup',
  'menagere-filet-argent': 'cutlery', 'couverts-or-manche-noir': 'cutlery',
  'serviette-brodee-or': 'napkin',
  'coupe-vague-argent': 'centre', 'plateau-miroir-argent': 'centre', 'plateau-miroir-or': 'centre', 'vide-poche-corail': 'centre',
  // the Tulipe table, as the showroom sets it (TABLES below): front-shot pieces lay out their overhead shot, A.F[slug].tb
  'set-de-table-tresse': 'mat', 'assiettes-tulipe': 'plate', 'serviette-noeud-bleu': 'fold', 'bol-tulipe': 'bowl', 'verre-pied-diamant': 'glass',
  'cuillere-goutte': 'spoon', 'cuillere-cafe-goutte': 'spoon', 'fourchette-goutte': 'cutlery', 'couteau-goutte': 'cutlery',
  'soupiere-tulipe': 'centre', 'saladier-tulipe': 'centre', 'saliere-colonne': 'centre', 'coquetier-lune': 'egg',
  // the Pagode table, an Asian setting from the showroom: sushi plate on bamboo, chopsticks, lidded mug, crumpled bowls and the stand
  // the Moucharabieh table, as the showroom sets it: greige lattice porcelain on gold-bee mats, smoky flutes, the ribbed decanter
  'set-de-table-abeilles': 'mat', 'assiettes-moucharabieh': 'plate', 'bol-moucharabieh': 'bowl', 'flute-ombre-fumee': 'glass', 'couverts-oeillet': 'cutlery', 'soupiere-moucharabieh': 'centre', 'carafe-cotelee': 'centre', 'plateau-vague-argent': 'centre',
  'assiette-pagode': 'plate', 'set-de-table-bambou': 'mat', 'baguettes-bambou': 'spoon', 'coupelle-sauce': 'butter', 'gobelet-cannele': 'glass', 'mug-pagode': 'cup', 'coupe-froissee-or': 'centre', 'coupe-froissee-argent': 'centre', 'serviteur-deux-etages': 'centre', 'serviteur-table-dore': 'centre',
  // the Casse-Noisette table, as the showroom sets it: soldier plates, the cut flute, black cutlery, paper napkins; the Sucre d'orge cups for the builder
  'assiette-casse-noisette': 'plate', 'assiette-dessert-casse-noisette': 'dessert', 'flute-taillee': 'glass', 'couverts-noirs': 'cutlery', 'serviettes-casse-noisette': 'napkin',
  'saliere-poivriere-casse-noisette': 'centre', 'presentoir-casse-noisette': 'centre', 'plat-soldat-casse-noisette': 'centre',
  'tasse-sucre-dorge-roi': 'cup', 'tasse-sucre-dorge-cor': 'cup', 'tasse-sucre-dorge-tambour': 'cup', 'tasse-sucre-dorge-couronne-tambour': 'cup', 'tasse-sucre-dorge-couronne-trompette': 'cup',
  // the Calligraphie table, as the showroom sets it: onyx kufic porcelain on the gold scalloped mat, polished gold cutlery, the Mosaïque glass, crackle bowls and the gold branch
  'set-de-table-or-brode': 'mat', 'service-calligraphie': 'plate', 'assiette-dessert-calligraphie': 'dessert', 'couverts-or-poli': 'cutlery', 'verre-mosaique': 'glass',
  'coupe-craquelee-grande': 'centre', 'coupe-craquelee-petite': 'centre', 'coupe-branche-doree': 'centre',
};
const MAX = { egg: 1, mat: 1, charger: 1, plate: 1, bowl: 1, dessert: 1, bread: 1, butter: 1, glass: 2, cup: 1, cutlery: 2, spoon: 2, rest: 1, napkin: 1, fold: 1, ring: 1, runner: 1, centre: 9 };
const LAYER = { mat: 0, runner: 0, napkin: 1, charger: 1, plate: 2, bread: 2, cutlery: 2, spoon: 2, rest: 3, ring: 3, bowl: 3, dessert: 4, butter: 4, glass: 4, cup: 4, egg: 4, centre: 5, fold: 5 };
// where each role sits at a place setting, in cm: x to the diner's right, y in from the table edge where they sit.
// As a table is set: forks on the left (on the napkin), knife then spoons on the right, the glass above the knife, bread and bowl up on the left.
// Cutlery is placed piece by piece in layout(): a fork goes left, a knife right (FORK_X / KNIFE_X), each further one a step out
const SLOT = { mat: [0, 20], charger: [0, 21], plate: [0, 21], bowl: [-16, 42], egg: [1, 43], dessert: [0, 21], bread: [-19, 39], butter: [-19, 39], glass: [[16, 39], [26, 34]],
  cup: [31, 37], cutlery: [0, 21], spoon: [[28, 21], [34, 21]], rest: [22, 36], napkin: [-23, 21], fold: [0, 21], ring: [-23, 21] };
const FORK_X = -22, KNIFE_X = 22, CUT_STEP = 6;
const PER_SEAT = r => r !== 'centre' && r !== 'runner';
const GROUPS = [
  ['Assiettes', ['charger', 'plate', 'bowl', 'dessert', 'bread']],
  ['Tasses', ['glass', 'cup']],
  ['Couverts', ['cutlery', 'spoon', 'egg', 'butter', 'rest']],
  ['Linge', ['mat', 'napkin', 'fold', 'ring', 'runner']],
  ['Centre de table', ['centre']],
];
const TB = s => A.F[s].tb || A.F[s];   // what lies on the table: the overhead shot when the piece is photographed from the front
// tables dressed at the showroom, ready to load: table/<id>/ opens one
const TABLES = [
  { id: 'tulipe', name: 'La table Tulipe', seats: 4, surface: 'marbre',
    picks: ['set-de-table-tresse', 'assiettes-tulipe', 'serviette-noeud-bleu', 'bol-tulipe', 'verre-pied-diamant', 'coquetier-lune', 'cuillere-goutte', 'cuillere-cafe-goutte', 'fourchette-goutte', 'couteau-goutte', 'soupiere-tulipe', 'saladier-tulipe', 'saliere-colonne'] },
  { id: 'moucharabieh', name: 'La table Moucharabieh', seats: 4, surface: 'chene',
    picks: ['set-de-table-abeilles', 'assiettes-moucharabieh', 'bol-moucharabieh', 'flute-ombre-fumee', 'couverts-oeillet', 'soupiere-moucharabieh', 'carafe-cotelee', 'plateau-vague-argent'] },
  { id: 'pagode', name: 'La table Pagode', seats: 2, surface: 'marbre',
    picks: ['assiette-pagode', 'set-de-table-bambou', 'baguettes-bambou', 'coupelle-sauce', 'gobelet-cannele', 'mug-pagode', 'coupe-froissee-or', 'coupe-froissee-argent', 'serviteur-deux-etages', 'serviteur-table-dore'] },
  { id: 'casse-noisette', name: 'La table Casse-Noisette', seats: 4, surface: 'chene',
    picks: ['assiette-casse-noisette', 'assiette-dessert-casse-noisette', 'flute-taillee', 'couverts-noirs', 'serviettes-casse-noisette', 'saliere-poivriere-casse-noisette', 'presentoir-casse-noisette', 'plat-soldat-casse-noisette'] },
  { id: 'calligraphie', name: 'La table Calligraphie', seats: 4, surface: 'marbre',
    picks: ['set-de-table-or-brode', 'service-calligraphie', 'assiette-dessert-calligraphie', 'couverts-or-poli', 'verre-mosaique', 'coupe-branche-doree', 'coupe-craquelee-grande', 'coupe-craquelee-petite'] },
];
window.VHtables = TABLES;
const packOf = p => p.pack || 1;   // only a piece sold as a set says so
const buyOf = picks => [...new Set(picks.filter(s => A.P[s]).map(s => A.P[s].set && A.P[A.P[s].set] ? A.P[s].set : s))];   // a piece sold only inside a set (p.set) lays on the table, but what is bought is its set, once
window.VHtableLines = id => {   // what to put in the selection for a whole dressed table
  const t = TABLES.find(x => x.id === id);
  return t ? buyOf(t.picks).map(s => ({ slug: s, ...(packOf(A.P[s]) > 1 && PER_SEAT(ROLE[s]) ? { n: Math.ceil(t.seats / packOf(A.P[s])) } : { n: PER_SEAT(ROLE[s]) ? t.seats : 1 }) })) : [];
};
const SURFACES = [
  { id: 'chene', name: 'Chêne clair', img: 'img/s/oak-tile.webp', cm: 162 },
  { id: 'marbre', name: 'Marbre', img: 'img/s/marble-tile.webp', cm: 120, slab: true },   // one slab: a repeated tile showed its seam across long tables
  { id: 'nappe', name: 'Nappe ivoire', img: 'img/s/linen-ivory.webp', cm: 32 },
];
const START = { seats: 4, surface: 'nappe', picks: ['assiette-or-brossee', 'assiette-celadon', 'assiette-celadon-petite', 'tasse-celadon', 'menagere-filet-argent', 'serviette-brodee-or', 'coupe-vague-argent'] };
let T = null;   // { seats, surface, picks: [slug…] }
try { T = JSON.parse(localStorage.getItem('vhTable') || 'null'); } catch (e) { }
if (T && Array.isArray(T.picks)) T.picks = T.picks.filter(s => ROLE[s]);   // a table saved with pieces no longer sold starts over
if (!T || !Array.isArray(T.picks) || !T.picks.length) T = JSON.parse(JSON.stringify(START));
const saveT = () => { try { localStorage.setItem('vhTable', JSON.stringify(T)); } catch (e) { } };
function qtyOf(slug) {
  const p = A.P[slug], r = ROLE[slug] || 'surface';
  if (!PER_SEAT(r) || r === 'surface') return { n: 1, label: '' };
  const pack = packOf(p);
  if (pack > 1) { const n = Math.ceil(T.seats / pack); return { n, label: n === 1 ? 'coffret pour 6' : `${n} coffrets de 6` }; }
  return { n: T.seats, label: p.price == null ? 'sur demande' : `${T.seats} × ${A.money(p.price)}` };
}
function lines() {
  const out = buyOf(T.picks).map(s => ({ slug: s, ...qtyOf(s) }));
  const surf = SURFACES.find(x => x.id === T.surface);
  if (surf?.slug) out.push({ slug: surf.slug, n: 1, label: '' });
  return out.map(l => ({ ...l, sum: A.P[l.slug].price == null ? null : A.P[l.slug].price * l.n }));
}
function dims(n) { return { L: n <= 2 ? 110 : (n / 2) * 72 + 26, W: 104 }; }
// what lies at one seat for a pick: a cutlery set (its card is the fork) also lays its knife from p.more, so a ménagère reads as one
const KNIFE = /^couteau/i;
function layFor(slug) {
  const p = A.P[slug], f = TB(slug), out = [{ f, slug }];
  if (ROLE[slug] === 'cutlery' && p.more) { const k = p.more.find(m => KNIFE.test(m.label || '')); if (k) out.push({ f: { src: k.src, w: k.w, h: k.h, cm: k.cm, pad: 0 }, slug, extra: true }); }
  return out;
}
// the table grows wider when the centre needs room: seat pieces keep their places, the middle band fits the biggest centre piece
function sizeOf(picks, seats) {
  const d = dims(seats), cm = s => { const f = TB(s); return f.cm * Math.min(f.w, f.h) / Math.max(f.w, f.h); };   // depth across the table
  const centre = picks.filter(s => ROLE[s] === 'centre');
  if (!centre.length) return d;
  let reach = 0;
  picks.forEach(s => { const r = ROLE[s]; if (!r || !PER_SEAT(r)) return; const sl = Array.isArray(SLOT[r][0]) ? SLOT[r] : [SLOT[r]];
    sl.forEach(([, y]) => { const f = TB(s); reach = Math.max(reach, y + f.cm * f.h / Math.max(f.w, f.h) / 2); }); });
  const band = Math.max(...centre.map(cm));
  return { L: d.L, W: Math.max(d.W, Math.ceil(2 * reach + band + 8)) };
}

// the showroom tables, offered first in the tray: the visitor tries one, then takes out what they do not want
const setPicks = t => [...new Set(t.picks)].filter(s => A.P[s] && A.F[s]);
const FACE = ['plate', 'glass', 'cutlery', 'centre', 'dessert', 'cup', 'bowl', 'mat', 'napkin'];
const faceOf = t => { const ps = setPicks(t), out = [];   // four pieces that say the table: its plate, its glass, its cutlery, its centre
  FACE.forEach(r => { const s = ps.find(x => ROLE[x] === r && !out.includes(x)); if (s && out.length < 4) out.push(s); });
  ps.forEach(s => { if (out.length < 4 && !out.includes(s)) out.push(s); }); return out; };
const item = s => `<button type="button" class="tb-it" data-s="${s}"><span class="th"><img alt="" src="${A.F[s].src}"></span><span class="nm">${A.P[s].name}</span><span class="pr"></span><span class="ck" aria-hidden="true"></span></button>`;

function buildTable() {
  const SETS = TABLES.filter(t => t.picks.every(s => A.P[s]));
  const el = frame('table', 'Dresser la table');
  el.insertAdjacentHTML('beforeend', `
    <header class="tb-h"><p class="k">Composer</p><h2 class="h">Dressez votre table</h2>
      <p class="sub">Chaque pièce posée à sa vraie taille. Choisissez, la table se dresse, le showroom prépare.</p>
      <div class="ctl"><div class="seg seats" role="group" aria-label="Convives">${[2, 4, 6, 8].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}<span class="lb">convives</span></div>
      <div class="seg surf" role="group" aria-label="La table">${SURFACES.map(s => `<button type="button" data-s="${s.id}" title="${s.name}"><i style="background-image:url(${s.img})"></i><span>${s.name}</span></button>`).join('')}</div></div>
    </header>
    <div class="tb-stage"><div class="tb-rot"><div class="tb-table"></div></div></div>
    <aside class="tb-tray" aria-label="Les pièces">
      <div class="tb-tabs" role="tablist"><button type="button" role="tab" data-m="sets">Les tables</button><button type="button" role="tab" data-m="pieces">Pièce par pièce</button></div>
      <div class="tb-pane" data-m="sets"><p class="tb-note">Dressées au showroom. Essayez-en une, puis retirez ce que vous ne voulez pas.</p>
        ${SETS.map(t => `<div class="tb-set" data-t="${t.id}"><button type="button" class="tb-set-hd" aria-expanded="false">
          <span class="mo">${faceOf(t).map(s => `<span class="th" data-s="${s}"><img alt="" src="${A.F[s].src}"></span>`).join('')}</span>
          <span class="tx"><span class="nm">${t.name}</span><span class="mt">${t.seats} convives · ${setPicks(t).length} pièces</span></span><span class="st"></span></button>
          <div class="tb-set-bd"><div class="in"><div class="tb-list">${setPicks(t).map(item).join('')}</div>
            <p class="tb-set-ft"><button type="button" class="tb-reset">remettre la table entière</button><button type="button" class="tb-more">ajouter d’autres pièces →</button></p></div></div></div>`).join('')}
      </div>
      <div class="tb-pane" data-m="pieces" hidden>${GROUPS.map(([g, roles]) => `<h3>${g}</h3><div class="tb-list">${Object.keys(ROLE).filter(s => roles.includes(ROLE[s]) && A.P[s]).map(item).join('')}</div>`).join('')}
      <button type="button" class="tb-clear">vider la table</button></div></aside>
    <footer class="tb-bar"><p class="sum"><b class="tot"></b><span class="cnt"></span></p>
      <div class="bt"><button type="button" class="sb dark r tb-add"><span class="t" data-label="${innerWidth <= 480 ? 'ajouter' : innerWidth <= 760 ? 'tout ajouter' : 'tout ajouter à la sélection'}"></span><span class="ic" aria-hidden="true">+</span></button><a class="sb light r tb-wa" target="_blank" rel="noopener"><span class="t" data-label="${innerWidth <= 760 ? 'envoyer au showroom' : 'envoyer ma table au showroom'}"></span><span class="ic" aria-hidden="true">→</span></a></div></footer>`);
  A.rollAll(el);
  $$('.tb-it .th img', el).forEach(im => A.place(im, im.closest('.tb-it').dataset.s, .78));
  $$('.tb-set .mo .th img', el).forEach(im => A.place(im, im.parentNode.dataset.s, .8));
  const tray = $('.tb-tray', el);
  let mode = 'sets', openSet = T.from || null;
  function setMode(m) {   // « Les tables » or « Pièce par pièce »: the tray shows one at a time
    mode = m;
    $$('.tb-tabs [data-m]', el).forEach(b => b.setAttribute('aria-selected', b.dataset.m === m));
    $$('.tb-pane', el).forEach(p => { p.hidden = p.dataset.m !== m; });
    tray.scrollTop = 0;
    if (!RM) gsap.fromTo($(`.tb-pane[data-m="${m}"]`, el).children, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: 'power3.out', stagger: .03 });
  }
  const table = $('.tb-table', el), stage = $('.tb-stage', el), rot = $('.tb-rot', el);
  let k = 1, vertical = false;

  function fit() {   // px per cm so the whole table fits the stage; on a tall stage the table turns upright
    const { L, W } = sizeOf(T.picks, T.seats), sw = stage.clientWidth - 40, sh = stage.clientHeight - 40;
    vertical = sh > sw * 1.15;
    k = vertical ? Math.min(sw / W, sh / L) : Math.min(sw / L, sh / W);
    table.style.width = L * k + 'px'; table.style.height = W * k + 'px';
    rot.style.width = (vertical ? W : L) * k + 'px'; rot.style.height = (vertical ? L : W) * k + 'px';
    table.style.rotate = vertical ? '90deg' : '0deg';
    table.style.left = vertical ? ((W - L) * k / 2) + 'px' : '0px'; table.style.top = vertical ? ((L - W) * k / 2) + 'px' : '0px';
    const s = SURFACES.find(x => x.id === T.surface);
    table.style.backgroundImage = `url(${s.img})`; table.style.backgroundSize = s.slab ? 'cover' : `${s.cm * k}px auto`; table.style.backgroundPosition = 'center';
    table.dataset.surface = s.id;
  }
  function pieceEl(slug, cx, cy, rotDeg, layer, f = TB(slug)) {   // centred on (cx, cy) cm, at real size
    const m = Math.max(f.w, f.h), long = f.cm * k * (1 + 2 * (f.pad || 0));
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
    const { L, W } = sizeOf(T.picks, T.seats), per = T.seats / 2, made = [];
    const byRole = {};
    T.picks.forEach(s => { const r = ROLE[s]; if (r) (byRole[r] ||= []).push(s); });
    for (let side = 0; side < 2; side++) for (let i = 0; i < per; i++) {   // seats facing each other
      const sx = (i + .5) * L / per, seat = [];
      for (const [r, list] of Object.entries(byRole)) {
        if (!PER_SEAT(r)) continue;
        let forks = 0, knives = 0;
        list.flatMap(layFor).forEach(({ slug: s, f, extra }, j) => {
          let x, y;
          if (r === 'cutlery') {   // a ménagère's card is its fork, its knife comes from p.more (extra); a knife sold alone says so in its name
            const knife = extra || KNIFE.test(A.P[s].name);
            x = knife ? KNIFE_X + CUT_STEP * knives++ : FORK_X - CUT_STEP * forks++; y = SLOT.cutlery[1];
          } else {
            const sl = SLOT[r], many = Array.isArray(sl[0]), last = many ? sl[sl.length - 1] : sl;
            [x, y] = !many ? sl : sl[j] || [last[0] + CUT_STEP * (j - sl.length + 1), last[1]];   // a third spoon steps further out
          }
          // side 0 sits along the top edge looking down the table: its setting is turned to face them, so their right is the screen's left.
          // side 1 sits along the bottom edge looking up: the pictures stand as shot, their right is the screen's right
          const cx = side ? sx + x : sx - x, cy = side ? W - y : y;
          const d = pieceEl(s, cx, cy, side ? 0 : 180, LAYER[r], f); if (extra) d.classList.add('x'); seat.push(d);
        });
      }
      made.push(seat);
    }
    const centre = (byRole.centre || []);
    if (byRole.runner) made.push([pieceEl(byRole.runner[0], L / 2, W / 2, 90, LAYER.runner)]);
    if (centre.length) {   // the centre pieces share the middle line, biggest in the middle
      const sizes = centre.map(s => TB(s).cm), gap = 6, total = sizes.reduce((a, b) => a + b, 0) + gap * (centre.length - 1);
      const order = centre.map((s, i) => [s, sizes[i]]).sort((a, b) => b[1] - a[1]);
      const row = []; order.forEach(([s], i) => (i % 2 ? row.push(s) : row.unshift(s)));
      let x = L / 2 - Math.min(total, L - 20) / 2; const squeeze = Math.min(1, (L - 20) / total);
      made.push(row.map(s => { const c = TB(s).cm * squeeze; const pc = pieceEl(s, x + c / 2, W / 2, 0, LAYER.centre); x += c + gap * squeeze; return pc; }));
    }
    made.flat().forEach(d => table.appendChild(d));
    if (animate && !RM) {
      const seats = made.map(g => g.filter(d => !only || d.dataset.s === only).map(d => d.firstChild)).filter(g => g.length);
      seats.forEach((g, i) => {
        gsap.fromTo(g, { y: -18, scale: 1.14, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .55, ease: 'power3.out', stagger: .06, delay: (only ? 0 : .5) + i * (only ? .07 : .14) });
      });
    }
    sync();
  }
  function sync() {
    $$('.seats [data-n]', el).forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === T.seats));
    $$('.surf [data-s]', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.s === T.surface));
    $$('.tb-set', el).forEach(c => {
      const t = SETS.find(x => x.id === c.dataset.t), on = T.from === t.id, ps = setPicks(t);
      const out = on ? ps.filter(s => !T.picks.includes(s)).length : 0, extra = on ? T.picks.filter(s => !ps.includes(s)).length : 0;
      c.classList.toggle('on', on); c.classList.toggle('open', openSet === t.id); c.classList.toggle('edited', on && (out + extra) > 0);
      $('.tb-set-hd', c).setAttribute('aria-expanded', openSet === t.id);
      $('.st', c).textContent = !on ? 'essayer' : out ? `${out} retirée${out > 1 ? 's' : ''}` : extra ? 'modifiée' : 'sur la table';
    });
    $$('.tb-it', el).forEach(b => { const s = b.dataset.s, on = T.picks.includes(s); b.setAttribute('aria-pressed', on); const q = qtyOf(s); $('.pr', b).textContent = q.label ? `${q.label}` : A.money(A.P[s].price); });
    const ls = lines(), tot = ls.reduce((a, l) => a + (l.sum || 0), 0), ask = ls.some(l => l.sum == null);
    const totTxt = ask ? (tot ? A.money(tot) + ' + sur demande' : 'Prix sur demande') : A.money(tot);
    $('.tot', el).textContent = totTxt;
    $('.cnt', el).textContent = `${T.seats} convives · ${ls.length} pièce${ls.length > 1 ? 's' : ''}`;
    const msg = `Bonjour, voici la table que j’ai dressée sur votre site, pour ${T.seats} convives :\n` +
      ls.map(l => `· ${A.P[l.slug].name}${l.n > 1 || PER_SEAT(ROLE[l.slug] || '') ? ` × ${l.n}${packOf(A.P[l.slug]) > 1 ? ' coffret' + (l.n > 1 ? 's' : '') : ''}` : ''} : ${A.money(l.sum)}`).join('\n') +
      `\n${ask ? 'Pouvez-vous me donner les prix et ' : 'Total : ' + A.money(tot) + '.\nPouvez-vous '}me la préparer ?`;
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
  const dress = id => {   // load a table the showroom dressed: its pieces, its seats, its surface
    const t = TABLES.find(x => x.id === id);
    if (!t || !t.picks.every(s => A.P[s])) return false;
    T = { seats: t.seats, surface: t.surface, picks: t.picks.slice(), from: t.id };
    openSet = t.id;
    return true;
  };
  function toTop(c) {   // once the card above has folded, the chosen one rises under the tabs
    if (tray.scrollHeight <= tray.clientHeight + 2) return;
    tray.scrollBy({ top: c.getBoundingClientRect().top - tray.getBoundingClientRect().top - $('.tb-tabs', el).offsetHeight - 14, behavior: RM ? 'auto' : 'smooth' });
  }
  $$('.tb-tabs [data-m]', el).forEach(b => b.onclick = () => { if (b.dataset.m !== mode) setMode(b.dataset.m); });
  $$('.tb-set', el).forEach(c => {
    const id = c.dataset.t;
    $('.tb-set-hd', c).onclick = () => {   // another table: it is dressed at once and opens on its pieces; the one on the table opens or folds
      if (T.from !== id) { if (dress(id)) { layout({ animate: true }); setTimeout(() => toTop(c), 520); } }
      else { openSet = openSet === id ? null : id; sync(); }
    };
    $('.tb-reset', c).onclick = () => { if (dress(id)) layout({ animate: true }); };
    $('.tb-more', c).onclick = () => setMode('pieces');
  });
  $('.tb-clear', el).onclick = () => { const all = $$('.tb-pc img', table); T.picks = []; T.from = null; openSet = null; if (RM || !all.length) layout(); else gsap.to(all, { y: -12, opacity: 0, duration: .3, stagger: .008, onComplete: () => layout() }); sync(); };
  $('.tb-add', el).onclick = () => { lines().forEach(l => A.addToCart(l.slug, l.n)); A.toast('Votre table est dans la sélection'); };
  const ro = new ResizeObserver(() => layout()); ro.observe(stage);
  el._enter = arg => {
    if (arg) dress(arg);
    setMode('sets');
    const words = splitWords($('.h', el));
    if (!RM) { gsap.from(words, { yPercent: 110, duration: .9, ease: 'power4.out', stagger: .05, delay: .45 });
      gsap.from([$('.k', el), $('.sub', el), $('.ctl', el), $('.tb-tray', el), $('.tb-bar', el)], { y: 20, opacity: 0, duration: .7, ease: 'power3.out', stagger: .06, delay: .55 });
      gsap.from(rot, { scale: .96, opacity: 0, duration: .9, ease: 'power3.out', delay: .35, clearProps: 'transform' }); }   // the wrapper, so GSAP never touches the table's own rotate
    requestAnimationFrame(() => layout({ animate: true }));
  };
  return el;
}

/* ───────── 3 · « Idées cadeaux » ───────── */
const QS = [
  { q: 'Pour quelle occasion ?', k: 'when', o: [['mariage', 'Un mariage'], ['omra', 'Un retour de la Omra'], ['anniv', 'Un anniversaire'], ['maison', 'Une crémaillère']] },
  { q: 'Pour qui ?', k: 'who', o: [['elle', 'Pour elle'], ['lui', 'Pour lui'], ['deux', 'Pour un couple'], ['famille', 'Pour toute la famille']] },
  { q: 'Quel budget ?', k: 'budget', o: [['500', 'Moins de 500 MAD'], ['1000', '500 à 1 000 MAD'], ['plus', 'Plus de 1 000 MAD'], ['bon', 'Un bon d’achat']] },
];
/* what fits: each answer weighs the shop's own tags (tags.js, chosen by hand: mariage, omra, crémaillère, cadeau femme…)
   and the collections; the occasion's own tag weighs most. A ~tag (a lighter one) counts half */
const OCC = {
  mariage: { tag: 'mariage', t: { coffret: 1.5, cristal: 1, 'art de la table': .5, 'doré': .5, 'argenté': .5, 'verre à pied': .5 },
    c: { service: 2, plateaux: 2, coupes: 2, assiettes: 2, couverts: 1.5, verrerie: 1.5, carafes: 1, linge: 1, tasses: .5, theieres: .5 } },
  omra: { tag: 'omra', t: { 'thé': 2, 'théière': 2, 'verre à thé': 2, 'café': 1, encens: 1.5, marocain: 1, ramadan: 1, 'aïd': .5, plateau: 1, tasse: .5 },
    c: { theieres: 2.5, tasses: 2, plateaux: 1.5, parfums: 1, deco: .5, service: .5, verrerie: .5 } },
  anniv: { tag: 'anniversaire', t: { 'bougie parfumée': 1.5, cadeau: 1, diffuseur: 1, vase: .5, 'fête des mères': .5 },
    c: { parfums: 2, vases: 2, deco: 2, lumiere: 1.5, boites: 1, fleurs: 1, tasses: .5, bar: .5 } },
  maison: { tag: 'crémaillère', t: { vase: 1, plateau: 1, 'vide-poche': 1, 'décoration': .5, "parfum d'intérieur": .5, photophore: .5 },
    c: { vases: 2, deco: 2, plateaux: 1.5, lumiere: 1.5, boites: 1, carafes: 1, service: 1, parfums: 1, linge: .5 } },
};
const WHO = {
  elle: { t: { 'cadeau femme': 3, floral: .5 }, c: { parfums: 1, vases: 1, fleurs: 1, tasses: .5, boites: .5, bain: .5 } },
  lui: { t: { 'cadeau homme': 3, cuir: 1, bar: 1, jeu: 1 }, c: { deco: 1, bar: 1.5, carafes: 1, boites: .5, theieres: .5 }, not: { fleurs: 3, bain: 2, linge: 1, floral: 2, rose: 1, papillons: 2, 'cadeau femme': 1.5 } },
  deux: { t: { 'art de la table': .5 }, c: { service: 1, assiettes: 1, verrerie: 1, couverts: 1, coupes: 1, plateaux: .5, carafes: .5 }, six: 1.5 },
  famille: { t: { 'art de la table': .5 }, c: { service: 1.5, theieres: 1, plateaux: 1, assiettes: 1, tasses: 1, linge: .5, couverts: .5 }, six: 1.5 },
};
const RANGE = { 500: [100, 500], 1000: [500, 1000], plus: [1000, 5000] };   // nothing under 100 MAD is offered as a gift
// a glass, a cup, a plate or a place setting is given by six: the idea is then the six, priced together
const SIX = /^(Verre|Flûte|Coupe|Gobelet|Tasse|Mug|Assiette|Petite assiette|Bol|Coupelle|Couverts)\b/;
const isSix = p => ['verrerie', 'tasses', 'assiettes', 'couverts'].includes(p.col) && !p.pack && SIX.test(p.name) && !/Degrenne|Initiale/.test(p.name);
const WHEN_TXT = { mariage: 'pour un mariage', omra: 'pour un retour de la Omra', anniv: 'pour un anniversaire', maison: 'pour une crémaillère' };
const WHO_TXT = { elle: 'pour elle', lui: 'pour lui', deux: 'pour un couple', famille: 'pour toute la famille' };
// the envelope photographs and where the body, mouth, flap and seal sit on them (fractions of the canvas; gen/envelope.py)
const ENV = {"open": "img/bon/env-open.webp?v=1", "w": 1600, "h": 1181, "body": [0.0082, 0.3301, 0.9909, 0.9842], "mouth": 0.3593, "flap": 0.4307, "tip": 0.4307, "seal": [0.5005, 0.7608, 0.0731], "plain": "img/bon/env-plain.webp?v=1", "seal_img": "img/bon/env-seal.webp?v=1", "ribbon": "img/bon/env-ribbon.webp?v=1"};
const BONS = [500, 1000, 1500];
let tagsP = null;   // the shop's tags load with the gift finder (the same file and stamp as the search, so one download serves both)
const loadTags = () => window.VH_TAGS ? Promise.resolve() : tagsP || (tagsP = new Promise(ok => {
  const s = document.createElement('script'); s.src = 'tags.js?v=1'; s.async = true; s.onload = s.onerror = ok; document.head.appendChild(s); }));
function gifts(ans) {   // every idea inside the budget, with how well it fits the occasion and the person
  const [lo, hi] = RANGE[ans.budget], T = window.VH_TAGS || {}, o = OCC[ans.when], w = WHO[ans.who] || {};
  const out = [];
  for (const p of Object.values(A.P)) {
    if (p.hide || p.set || p.price == null || !A.F[p.slug]) continue;
    const tags = new Map((T[p.slug] || []).map(t => t[0] === '~' ? [t.slice(1), .5] : [t, 1]));
    const tw = m => Object.entries(m || {}).reduce((a, [t, v]) => a + (tags.get(t) || 0) * v, 0);
    let s = (tags.get(o.tag) || 0) * 4 + tw(o.t) + (o.c[p.col] || 0) + tw(w.t) + ((w.c || {})[p.col] || 0)
      - tw(w.not) - ((w.not || {})[p.col] || 0) + (tags.get('cadeau') || 0) * .5;
    const six = isSix(p);
    for (const q of six ? [1, 6] : [1]) {
      const total = p.price * q;
      if (total < lo || total > hi) continue;
      // a single glass or plate is a small present; for a couple, a family or a wedding the six are the gift
      const k = !six ? 0 : q === 6 ? (w.six || 0) + (ans.when === 'mariage' ? 1 : 0) : (w.six || ans.when === 'mariage' ? -2 : -.5);
      out.push({ p, q, total, s: s + k });
    }
  }
  return out.sort((a, b) => b.s - a.s);
}
function suggest(all, seen) {   // three ideas, each from its own collection, never one already shown in this round of ideas
  if (!all.length) return [];
  const best = all[0].s;
  let pool = all.filter(i => i.s >= best - 3.5);   // the ones that really fit, or at least the 12 best when few do
  if (pool.length < 12) pool = all.slice(0, 12);
  let fresh = pool.filter(i => !seen.has(i.p.slug));
  if (fresh.length < 3) { const last = [...seen].slice(-3); seen.clear(); last.forEach(x => seen.add(x)); fresh = pool.filter(i => !seen.has(i.p.slug)); if (fresh.length < 3) fresh = pool; }
  // a weighted draw: the better a piece fits the more often it comes up, without the same three every time
  const lo = Math.min(...fresh.map(i => i.s));
  const drawn = fresh.map(i => [i, Math.pow(Math.random(), 1 / (i.s - lo + 1))]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const out = [], cols = new Set(), slugs = new Set();
  for (const i of drawn) { if (out.length === 3) break; if (!cols.has(i.p.col) && !slugs.has(i.p.slug)) { out.push(i); cols.add(i.p.col); slugs.add(i.p.slug); } }
  for (const i of drawn) { if (out.length === 3) break; if (!slugs.has(i.p.slug)) { out.push(i); slugs.add(i.p.slug); } }
  out.forEach(i => seen.add(i.p.slug));
  return out;
}
function buildGift() {
  const el = frame('cadeau', 'Idées cadeaux');
  el.insertAdjacentHTML('beforeend', `<div class="gf"><header class="gf-h"><p class="k">Idées cadeaux</p><p class="st"></p></header><div class="gf-body"></div></div>`);
  const body = $('.gf-body', el), st = $('.st', el), ans = {};
  const seen = new Set();   // the pieces already shown since the answers were given
  let all = null;
  loadTags();
  function ask(i) {
    const Q = QS[i]; st.textContent = `${i + 1} / ${QS.length}`;
    body.innerHTML = `<h2 class="q">${Q.q}</h2><div class="opts">${Q.o.map(([v, t]) => `<button type="button" class="opt" data-v="${v}"><span class="n">${String(Q.o.findIndex(o => o[0] === v) + 1).padStart(2, '0')}</span><span class="t">${t}</span><span class="ar" aria-hidden="true">→</span></button>`).join('')}</div>
      ${i ? '<button type="button" class="back">← question précédente</button>' : ''}`;
    const words = splitWords($('.q', body));
    if (!RM) { gsap.from(words, { yPercent: 110, duration: .8, ease: 'power4.out', stagger: .05, delay: i ? .05 : .5 });
      gsap.from($$('.opt', body), { y: 24, opacity: 0, duration: .6, ease: 'power3.out', stagger: .06, delay: i ? .2 : .65 }); }
    $$('.opt', body).forEach(b => b.onclick = () => { ans[Q.k] = b.dataset.v; all = null; seen.clear(); out(() => i + 1 < QS.length ? ask(i + 1) : ans.budget === 'bon' ? bon() : result()); });
    $('.back', body)?.addEventListener('click', () => out(() => ask(i - 1)));
    if (i) { const q = $('.q', body); q.tabIndex = -1; q.focus({ preventScroll: true }); }   // keyboard users land on the new question, not on a lost button
  }
  function out(next) { if (RM) return next(); gsap.to(body.children, { y: -20, opacity: 0, duration: .3, ease: 'power2.in', stagger: .03, onComplete: next }); }
  function result() {
    if (!window.VH_TAGS && !result.waited) { result.waited = true; return loadTags().then(result); }   // the tags are small and usually here long before the last answer
    all = all || gifts(ans);
    const ids = suggest(all, seen); st.textContent = 'Nos trois idées';
    const budget = QS.find(q => q.k === 'budget').o.find(o => o[0] === ans.budget)[1];
    const msg = `Bonjour, je cherche un cadeau ${WHEN_TXT[ans.when]}, ${WHO_TXT[ans.who]}, budget ${budget.charAt(0).toLowerCase() + budget.slice(1)}.\nVotre site me propose :\n` + ids.map(i => `· ${i.q > 1 ? i.q + ' × ' : ''}${i.p.name} (${A.money(i.total)})`).join('\n') + '\nQu’en pensez-vous ?';
    body.innerHTML = `<h2 class="q r">${cap(WHEN_TXT[ans.when])}, ${WHO_TXT[ans.who]}</h2>
      <div class="gf-cards">${ids.map(({ p, q, total }) => `<article class="gf-card"><button type="button" class="sq" data-s="${p.slug}" aria-label="Voir ${p.name}"><img alt="" src="${A.F[p.slug].src}"></button>
        <div class="in"><p class="su">${p.sub}</p><h3>${q > 1 ? `<span class="qx">${q}\u00a0×</span> ` : ''}${p.name}</h3><p class="pr">${A.money(total)}${q > 1 ? `<span class="pu">${A.money(p.price)} ${p.col === 'couverts' ? 'le couvert' : 'la pièce'}</span>` : ''}</p>
        <button type="button" class="sb dark r add" data-s="${p.slug}" data-q="${q}"><span class="t" data-label="${q > 1 ? `ajouter les ${q}` : 'ajouter'}"></span><span class="ic" aria-hidden="true">+</span></button></div></article>`).join('')}</div>
      <p class="note">Emballage cadeau offert, carte écrite à la main. Livraison à Tanger 20 MAD, partout au Maroc 35 MAD.</p>
      <div class="gf-end"><a class="sb light r" target="_blank" rel="noopener" href="${WA + encodeURIComponent(msg)}"><span class="t" data-label="demander conseil sur WhatsApp"></span><span class="ic" aria-hidden="true">→</span></a>
        <button type="button" class="again">trois autres idées</button><button type="button" class="restart">recommencer</button></div>`;
    A.rollAll(body);
    $$('.gf-card .sq img', body).forEach(im => A.place(im, im.parentElement.dataset.s, .72));
    $$('.gf-card .sq', body).forEach(b => b.onclick = () => { const s = b.dataset.s; closeOverlay(); setTimeout(() => A.focusOn(s), RM ? 0 : 700); });
    $$('.gf-card .add', body).forEach(b => b.onclick = () => A.addToCart(b.dataset.s, +b.dataset.q || 1));
    $('.again', body).onclick = () => out(result);
    $('.restart', body).onclick = () => { seen.clear(); out(() => ask(0)); };
    if (!RM) { gsap.from(splitWords($('.q', body)), { yPercent: 110, duration: .8, ease: 'power4.out', stagger: .04 });
      gsap.from($$('.gf-card', body), { y: 40, opacity: 0, duration: .8, ease: 'power3.out', stagger: .1, delay: .15 });
      gsap.from($$('.gf-card .sq img', body), { scale: 0, duration: .7, ease: 'back.out(1.7)', stagger: .1, delay: .35, clearProps: 'transform' });
      gsap.from([$('.note', body), $('.gf-end', body)], { opacity: 0, y: 14, duration: .6, stagger: .08, delay: .6 }); }
  }
  function bon() {   // the gift card in the shop's real envelope, photographed open and sealed; the flap folds down for real; ordered on WhatsApp
    st.textContent = 'Bon d’achat';
    let amount = 1000, closed = false, flipped = false;
    const E = ENV, bw = E.body[2] - E.body[0], fold = E.body[1], fh = E.flap;
    const band = Array.from({ length: 10 }, (_, i) => `<span${i % 2 ? ' class="mi"' : ''}>VOGUE HOME</span>`).join('');
    const p = v => (v * 100).toFixed(3) + '%';
    body.innerHTML = `<h2 class="q r">Un bon d’achat, ${WHEN_TXT[ans.when]}</h2>
      <div class="bk">
        <div class="bk-stage" aria-hidden="true" style="aspect-ratio:${E.w}/${E.h}">
          <i class="bk-ground" style="left:${p(E.body[0] + bw * .02)};width:${p(bw * .96)};top:${p(E.body[3] - .035)}"></i>
          <div class="bk-flap" style="left:${p(E.body[0])};width:${p(bw)};top:${p(fold - fh)};height:${p(fh)};--tip:${p(E.tip / fh)}">
            <div class="bk-fo"><img src="${E.open}" alt="" style="width:${p(1 / bw)};height:${p(1 / fh)};left:${p(-E.body[0] / bw)};top:${p(-(fold - fh) / fh)}"></div>
            <div class="bk-fc"><img src="${E.plain}" alt="" style="width:${p(1 / bw)};height:${p(1 / fh)};left:${p(-E.body[0] / bw)};top:${p(-fold / fh)}"></div>
          </div>
          <div class="bk-card" style="left:${p(E.body[0] + bw * .06)};width:${p(bw * .88)};top:${p(E.mouth)}"><div class="bk-flip">
            <div class="bk-face bk-front"><div class="bk-band">${band}</div>
              <p class="bk-t">BON<br>D’ACHAT</p><svg class="bk-sw" viewBox="0 0 60 12"><path d="M2 8 C 12 1, 22 1, 31 6 S 50 11, 58 3" /></svg>
              <div class="bk-val"><b class="bk-n"></b><sup>Dhs</sup></div>
              <p class="bk-so"><span><i></i>Voguehome_tanger</span><span><i></i>Vogue home</span></p></div>
            <div class="bk-face bk-back"><p>VOGUE HOME</p></div>
          </div></div>
          <img class="bk-inside" src="${E.open}" alt="" style="clip-path:inset(${p(fold - .004)} 0 ${p(1 - E.mouth - .004)} 0)">
          <img class="bk-front-env" src="${E.open}" alt="" style="clip-path:inset(${p(E.mouth)} 0 0 0)">
          <i class="bk-lip" style="left:${p(E.body[0])};width:${p(bw)};top:${p(E.mouth)}"></i>
          <div class="bk-closed"><img class="bk-plain" src="${E.plain}" alt=""><img class="bk-ribbon" src="${E.ribbon}" alt=""><img class="bk-seal" src="${E.seal_img}" alt="" style="transform-origin:${p(E.seal[0])} ${p(E.seal[1])}"></div>
        </div>
        <div class="bk-side">
          <p class="gf-lede">Ils choisiront eux-mêmes leurs pièces. Choisissez le montant.</p>
          <div class="bk-ams" role="radiogroup" aria-label="Montant du bon">${BONS.map(v => `<button type="button" class="bk-am" role="radio" data-v="${v}">${v}<sup>Dhs</sup></button>`).join('')}</div>
          <p class="bk-tg"><button type="button" class="bk-wrap">voir l’emballage</button><button type="button" class="bk-turn">retourner la carte</button></p>
          <p class="note bk-note"></p>
          <div class="gf-end"><a class="sb dark r gf-bon-wa" target="_blank" rel="noopener"><span class="t" data-label="commander le bon sur WhatsApp"></span><span class="ic" aria-hidden="true">→</span></a>
            <button type="button" class="see">voir plutôt des idées</button><button type="button" class="restart">recommencer</button></div>
        </div>
      </div>`;
    A.rollAll(body);
    const stage = $('.bk-stage', body), card = $('.bk-card', stage), flip = $('.bk-flip', stage), n = $('.bk-n', stage);
    const flap = $('.bk-flap', stage), plain = $('.bk-plain', stage), seal = $('.bk-seal', stage), rib = $('.bk-ribbon', stage), note = $('.bk-note', body);
    const OUT = -74, IN = 4;   // card position, % of its own height from the envelope's mouth
    const fmt = v => v.toLocaleString('fr-FR').replace(/\s/g, ' ');
    const sync = () => {
      $$('.bk-am', body).forEach(b => b.setAttribute('aria-checked', +b.dataset.v === amount));
      $('.gf-bon-wa', body).href = WA + encodeURIComponent(`Bonjour, je souhaite offrir un bon d’achat Vogue Home de ${A.money(amount)}, ${WHEN_TXT[ans.when]}.\nComment puis-je le commander ?`);
      $('.bk-wrap', body).textContent = closed ? 'sortir la carte' : 'voir l’emballage';
      $('.bk-turn', body).hidden = closed;
      note.textContent = closed ? `Bon de ${fmt(amount)} Dhs, scellé et noué.` : 'Remis dans son enveloppe scellée, nouée du ruban Vogue Home.';
    };
    const showNum = () => { n.textContent = amount; };
    const fold3d = { a: 0 };   // flap angle: 0 open (standing up), 180 folded down over the pocket
    const drawFlap = () => { gsap.set(flap, { rotateX: -fold3d.a }); flap.style.setProperty('--b', (1 - Math.sin(fold3d.a / 180 * Math.PI) * .3).toFixed(3)); flap.classList.toggle('over', fold3d.a > 2); };
    let tl = null;
    function setClosed(c) {
      closed = c; sync(); tl?.kill();
      tl = gsap.timeline();
      if (c) {
        if (flipped) { flipped = false; tl.to(flip, { rotateY: 0, duration: .45, ease: 'power3.inOut' }); }
        tl.to(card, { yPercent: IN, duration: .7, ease: 'power3.inOut' })
          .to(fold3d, { a: 180, duration: .85, ease: 'power2.inOut', onUpdate: drawFlap }, '-=.1')
          .set(plain, { opacity: 1 })
          .fromTo(seal, { opacity: 0, scale: 1.1 }, { opacity: 1, scale: 1, duration: .5, ease: 'power3.out' }, '+=.05')   // pressed on
          .fromTo(rib, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: .7, ease: 'power2.out' }, '-=.15');           // then tied
      } else {
        tl.to([rib, seal], { opacity: 0, duration: .35, ease: 'power1.inOut' })
          .set(plain, { opacity: 0 })
          .to(fold3d, { a: 0, duration: .75, ease: 'power2.inOut', onUpdate: drawFlap }, '-=.05')
          .to(card, { yPercent: OUT, duration: .8, ease: 'power3.out' }, '-=.12');
      }
      if (RM) tl.progress(1);
    }
    gsap.set(card, { yPercent: OUT }); gsap.set([plain, seal, rib], { opacity: 0 }); drawFlap();
    $$('.bk-am', body).forEach(b => b.onclick = () => {
      const v = +b.dataset.v; if (v === amount) return; amount = v; sync();
      if (RM || closed) return showNum();
      gsap.timeline().to(card, { yPercent: IN, duration: .38, ease: 'power2.in', onComplete: showNum }).to(card, { yPercent: OUT, duration: .6, ease: 'power3.out' });
    });
    $('.bk-wrap', body).onclick = () => setClosed(!closed);
    const turn = () => { if (closed) return; flipped = !flipped; gsap.to(flip, { rotateY: flipped ? 180 : 0, duration: RM ? 0 : .8, ease: 'power3.inOut' }); };
    $('.bk-turn', body).onclick = turn; card.onclick = turn;
    $('.see', body).onclick = () => { ans.budget = 'plus'; all = null; seen.clear(); out(result); };
    $('.restart', body).onclick = () => { seen.clear(); out(() => ask(0)); };
    showNum(); sync();
    if (!RM) { gsap.from(splitWords($('.q', body)), { yPercent: 110, duration: .8, ease: 'power4.out', stagger: .04 });
      gsap.from(stage, { y: 40, opacity: 0, duration: .9, ease: 'power3.out', delay: .1 });
      gsap.fromTo(card, { yPercent: IN }, { yPercent: OUT, duration: 1, ease: 'power3.out', delay: .55 });
      gsap.from($$('.bk-side > *', body), { opacity: 0, y: 14, duration: .6, stagger: .07, delay: .4 }); }
  }
  el._enter = () => ask(0);
  return el;
}
})();
