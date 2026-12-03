/* Vogue Home · la recherche
   A loupe in the header opens a full-screen search that reads themes, kinds of objects, colours, materials and brands
   in French, English, Spanish, Arabic and Darija, not only the names of the pieces.
   · the words: synonyms.js (tag → what people type) and tags.js (piece → tags); a piece without tags is still found by its text
   · matching: case, accents, Arabic vowel marks and plurals folded; prefixes while typing; one typo forgiven from 5 letters;
     several words must all match; « & », « / », « , » and « ou » give either side
   · ranking: the exact name, then the name, then a tag or theme, then the line and the description
   Collections, brands and products are read from VH at runtime, so a re-filed data.js needs nothing here. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, D = RM ? .001 : 1;
const firstHash = location.hash;   // app.js settles its own hash at boot; a shared #/recherche/<words> link is read before that
const ROUTE = '#/recherche';
let A;

/* ───────── words ───────── */
const AR_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
function fold(s) {
  return String(s || '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(AR_MARKS, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
function stem(w) {
  if (/[؀-ۿ]/.test(w)) {                 // Arabic: the article goes, the word stays
    if (w.length > 4 && w.startsWith('لل')) return w.slice(2);
    if (w.length > 3 && w.startsWith('ال')) return w.slice(2);
    return w;
  }
  if (w.length > 3 && /[aeiou]x$/.test(w)) return w.slice(0, -1);   // plateaux, cadeaux, oiseaux
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !/^\d+s$/.test(w)) return w.slice(0, -1);      // bougies, verres, velas, candles
  return w;
}
const words = s => fold(s).split(' ').filter(Boolean).map(stem);
const STOP = new Set(['de', 'des', 'du', 'la', 'le', 'les', 'l', 'd', 'un', 'une', 'et', 'pour', 'a', 'au', 'aux', 'en', 'avec', 'sur', 'dans', 'mon', 'ma', 'me', 'mes',
  'ton', 'ta', 'te', 'se', 'son', 'sa', 'ses', 'chez', 'par', 'je', 'j', 'cherche', 'veux', 'voudrais', 'svp', 'stp', 'merci', 'qui', 'que', 'quoi', 'of', 'for', 'and', 'with', 'to',
  'my', 'i', 'some', 'an', 'el', 'lo', 'los', 'del', 'para', 'con', 'unos', 'unas', 'mi', 'quiero', 'busco', 'dyal', 'dial', 'bghit', 'f', 'fi', 'li', 'w', 'في', 'من', 'على', 'و']
  .map(w => stem(fold(w))));
STOP.delete('te');   // « té » (Spanish tea) folds to « te »: a word to keep

/* ───────── the index ───────── */
let IDX = null;
/* the words (synonyms.js, tags.js: ~90 KB) are not on the first screen's path: they load when the search comes near (the
   loupe hovered, touched or focused, a search opened, a shared search link) or once the page has settled. Until then a search
   reads names and descriptions; the index is rebuilt with the words as soon as they land, and an open search runs again */
const WORDS = ['synonyms.js?v=1', 'tags.js?v=1'];   // their ?v= stamps live here now, not in index.html
let wordsP = null;
function loadWords() {
  if (window.VH_SYN && window.VH_TAGS) return Promise.resolve();
  return wordsP || (wordsP = Promise.all(WORDS.map(src => new Promise(ok => {
    const s = document.createElement('script'); s.src = src; s.async = false; s.onload = s.onerror = ok; document.head.appendChild(s);
  }))).then(() => { IDX = null; if (st) run(true); }));
}
function build() {
  const SYN = window.VH_SYN || {}, TAGS = window.VH_TAGS || {};
  const tagWord = new Map();      // stemmed word -> Map(tag -> quality): a single-word synonym 1, a word inside a phrase .7
  const phrases = new Map();      // 'casse noisette' -> Set(tag)
  const label = {};               // tag -> its French name, as shown
  const forms1 = new Map();       // tag -> the one-word ways to say it (to see the theme in a name: « Bougie … » for « candles »)
  const putW = (w, tag, q) => { if (!w || STOP.has(w)) return; let m = tagWord.get(w); if (!m) tagWord.set(w, m = new Map()); m.set(tag, Math.max(m.get(tag) || 0, q)); };
  const allTags = new Set(Object.keys(SYN)); Object.values(TAGS).forEach(l => l.forEach(t => allTags.add(t.replace(/^~/, ''))));
  for (const tag of allTags) {
    label[tag] = tag;
    const forms = [tag, ...String(SYN[tag] || '').split(',')].map(x => x.trim()).filter(Boolean);
    for (const f of forms) {
      const ws = words(f);
      if (!ws.length) continue;
      if (ws.length === 1) { putW(ws[0], tag, 1); if (!forms1.has(tag)) forms1.set(tag, new Set()); forms1.get(tag).add(ws[0]); }
      else { const k = ws.join(' '); if (!phrases.has(k)) phrases.set(k, new Set()); phrases.get(k).add(tag); ws.forEach(w => putW(w, tag, .7)); }
    }
  }
  const cols = Object.fromEntries((VH.collections || []).map(c => [c.id, c]));
  const items = [], textVocab = new Set();
  VH.products.forEach((p, i) => {
    if (p.hide) return;
    // word -> weight: name 10, brand 7, collection 6, line 4, description 2. The description and the collection only speak when the
    // word is not a known theme or kind: « bougies » must not bring every diffuser of the « Bougies Baobab » shelf.
    const terms = new Map(), hard = new Set();
    const put = (s, w, h) => words(s).forEach(t => { if (STOP.has(t)) return; textVocab.add(t); if (h) hard.add(t); if ((terms.get(t) || 0) < w) terms.set(t, w); });
    put(p.desc, 2); put(p.sub, 4, 1);
    const c = cols[p.col]; if (c && !/&/.test(c.name)) put(c.name, 6);   // « Assiettes & bols » would make every plate a bowl: a two-part name is left to the tags
    if (p.brand) put(p.brand, 7, 1);
    put(p.name, 10, 1);
    const tags = new Map();
    (TAGS[p.slug] || []).forEach(t => { const weak = t[0] === '~', k = weak ? t.slice(1) : t; tags.set(k, Math.max(tags.get(k) || 0, weak ? 4 : 8)); });
    if (p.brand) { const b = fold(p.brand); for (const tag of allTags) if (fold(tag) === b) tags.set(tag, 8); }
    items.push({ p, i, terms, hard, tags, nameF: fold(p.name), nameW: words(p.name), text: ' ' + words([p.name, p.sub, p.brand || ''].join(' ')).join(' ') + ' ' });
  });
  const tagVocab = [...tagWord.keys()], allVocab = [...new Set([...tagVocab, ...textVocab])];
  IDX = { tagWord, phrases, label, forms1, items, textVocab, tagVocab, allVocab, phraseKeys: [...phrases.keys()].sort((a, b) => b.split(' ').length - a.split(' ').length || b.length - a.length) };
}

/* one edit (insert, delete, change, or two letters swapped) */
function near1(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
/* what one typed word can mean: words of the vocabulary, each with a quality (exact 1, prefix .8, typo .6) */
function expand(t) {
  const out = new Map(), exact = IDX.tagWord.has(t) || IDX.textVocab.has(t);
  if (exact) out.set(t, 1);
  if (t.length >= 4 || !exact) for (const v of IDX.allVocab) if (v !== t && v.startsWith(t) && t.length >= 2) out.set(v, Math.max(out.get(v) || 0, .8));
  if (!out.size && t.length >= 5 && !/^\d+$/.test(t)) for (const v of IDX.allVocab) if (v.length >= 4 && near1(t, v)) out.set(v, .6);
  return out;
}
/* a typed word → { text: Map(word → q), tags: Map(tag → q) } */
function meaning(t) {
  const ex = expand(t), all = [];
  for (const [v, q] of ex) { const m = IDX.tagWord.get(v); if (m) for (const [tag, tq] of m) all.push([tag, q, tq]); }
  // a word that is itself the name of a theme or kind means that theme only: « bougie » is not also « porte-bougie »
  // and a whole word typed means itself, not the longer words it starts: « candle » is not « candlestick »
  const exact = all.some(x => x[1] === 1 && x[2] === 1), strong = all.some(x => x[2] === 1), tags = new Map();
  for (const [tag, q, tq] of all) if ((!strong || tq === 1) && (!exact || q === 1)) tags.set(tag, Math.max(tags.get(tag) || 0, q * tq));
  return { word: t, text: ex, tags, strong, any: ex.size > 0 };
}

function parse(q) {
  return String(q).split(/\s*(?:[&\/,;|+]|\s(?:ou|or else|o|او|أو)\s)\s*/i).map(g => {
    let ws = words(g); const units = [];
    // phrases first, the longest wins: « casse noisette », « fête des mères », « salle de bain », « pour lui »
    let s = ' ' + ws.join(' ') + ' ';
    for (const k of IDX.phraseKeys) if (s.includes(' ' + k + ' ')) { units.push({ phrase: k, tags: IDX.phrases.get(k) }); s = s.replace(' ' + k + ' ', ' '); }
    ws = s.trim().split(' ').filter(Boolean);
    const content = ws.filter(w => !STOP.has(w));
    (content.length ? content : ws).forEach(w => units.push(meaning(w)));
    return units;
  }).filter(u => u.length);
}

function scoreUnit(it, u) {
  if (u.phrase) {
    let best = 0;
    for (const tag of u.tags) best = Math.max(best, it.tags.get(tag) || 0);
    if (it.text.includes(' ' + u.phrase + ' ')) best = Math.max(best, 10);
    return best;
  }
  let best = 0;
  for (const [tag, q] of u.tags) { const w = it.tags.get(tag); if (w) best = Math.max(best, w * q); }
  for (const [v, q] of u.text) { const w = it.terms.get(v); if (w && (!u.strong || it.hard.has(v))) best = Math.max(best, w * q); }
  return best;
}

function search(q) {
  if (!IDX) build();
  const groups = parse(q), hit = new Map(), understood = new Map();
  for (const units of groups) {
    const live = units.filter(u => u.phrase || u.any);           // a word that means nothing at all (« svp », a stray letter) is set aside
    if (!live.length) continue;
    live.forEach(u => { const t = u.phrase ? [...u.tags] : u.strong ? [...u.tags.keys()] : []; t.forEach(k => understood.set(k, (understood.get(k) || 0) + 1)); });
    const inName = (it, u) => u.phrase ? it.text.includes(' ' + u.phrase + ' ') : it.nameW.some(w => u.text.has(w) || [...u.tags.keys()].some(k => IDX.forms1.get(k)?.has(w)));
    const qf = fold(units.map(u => u.phrase || u.word).join(' '));
    for (const it of IDX.items) {
      let sum = 0, ok = true;
      for (const u of live) { const s = scoreUnit(it, u); if (!s) { ok = false; break; } sum += s; }
      if (!ok) continue;
      if (it.nameF === qf) sum += 100;                             // the exact name first
      else if (qf.length > 2 && it.nameF.startsWith(qf)) sum += 30;
      else if (live.every(u => inName(it, u))) sum += 15;
      const prev = hit.get(it); if (!prev || prev < sum) hit.set(it, sum);
    }
  }
  const list = [...hit.entries()].sort((a, b) => b[1] - a[1] || a[0].i - b[0].i).map(([it]) => it.p);
  return { list, understood: [...understood.keys()].slice(0, 4) };
}

/* ───────── the overlay ───────── */
const THEMES = [   // the pills under the field: [label, what it searches]
  ['Noël', 'noël'], ['Bougies', 'bougie'], ['Cadeaux', 'cadeau'], ['Mariage', 'mariage'], ['Ramadan', 'ramadan'], ['Thé & café', 'thé & café'],
  ['Doré', 'doré'], ['Cristal', 'cristal'], ['Marocain', 'marocain'], ['Pour lui', 'cadeau homme'], ['Pour elle', 'cadeau femme'], ['Fleuri', 'floral'],
];
const PAGE = 36;
let el = null, input, grid, meta, pills, more, state = null, shown = [], drawn = 0, io = null, lastQ = null, typeT = 0;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const plural = n => n > 1 ? 'pièces' : 'pièce';

function make() {
  el = document.createElement('section');
  el.id = 'vsearch'; el.className = 'vs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Recherche');
  el.innerHTML = `<div class="vs-in">
      <header class="vs-h"><p class="k">Recherche</p><button class="ov-x vs-x" type="button" aria-label="Fermer la recherche"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.3" fill="none"/></svg></button></header>
      <label class="vs-field"><span class="sr">Chercher une pièce, un thème, une couleur</span>
        <svg class="vs-lp" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M15.4 15.4L21 21" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>
        <input type="search" id="vsQ" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Noël, bougies, verre doré…" aria-controls="vsGrid" aria-describedby="vsMeta">
        <button class="vs-clr" type="button" aria-label="Effacer" hidden><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="1.3" fill="none"/></svg></button>
      </label>
      <div class="vs-pills" role="group" aria-label="Thèmes"></div>
      <p class="vs-meta" id="vsMeta" role="status" aria-live="polite"></p>
      <div class="vs-grid" id="vsGrid"></div>
      <div class="vs-more" aria-hidden="true"></div>
    </div>`;
  document.body.appendChild(el);
  input = $('#vsQ', el); grid = $('.vs-grid', el); meta = $('.vs-meta', el); pills = $('.vs-pills', el); more = $('.vs-more', el);
  const counts = THEMES.map(([, q]) => search(q).list.length);
  pills.innerHTML = THEMES.map(([l, q], i) => `<button type="button" class="pill light" data-q="${esc(q)}" aria-pressed="false">${esc(l)}<small>${counts[i]}</small></button>`).join('');
  $$('.pill', pills).forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') === 'true'; input.value = on ? '' : b.dataset.q; run(true); input.focus({ preventScroll: true }); });
  $('.vs-x', el).onclick = () => close();
  const clr = $('.vs-clr', el);
  clr.onclick = () => { input.value = ''; run(true); input.focus(); };
  input.addEventListener('input', () => { clr.hidden = !input.value; clearTimeout(typeT); typeT = setTimeout(() => run(), 90); });
  grid.addEventListener('click', e => { const a = e.target.closest('.vs-c'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); pick(a.dataset.s); });
  io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) draw(); }, { root: el, rootMargin: '600px 0px' });
  io.observe(more);
}

function card(p) {
  const f = A.F[p.slug] || { src: p.img.src };
  return `<a class="vs-c" href="#/p/${p.slug}" data-s="${p.slug}"><span class="ph"><img alt="" loading="lazy" decoding="async" src="${f.src}"></span>
    <span class="pi"><span class="nm">${esc(p.name)}</span><span class="pr">${esc(A.money(p.price))}</span></span></a>`;
}
function draw() {
  if (drawn >= shown.length) { more.classList.remove('on'); return; }
  const next = shown.slice(drawn, drawn + PAGE), from = drawn;
  grid.insertAdjacentHTML('beforeend', next.map(card).join(''));
  drawn += next.length;
  const cards = $$('.vs-c', grid).slice(from);
  cards.forEach(c => { const im = $('img', c); try { A.place(im, c.dataset.s, .74); } catch (e) { im.classList.add('fit'); } });
  if (!RM && from === 0) gsap.from(cards.slice(0, 12), { y: 26, opacity: 0, duration: .7, ease: 'power3.out', stagger: .035, clearProps: 'transform,opacity' });
  more.classList.toggle('on', drawn < shown.length);
}

function run(now) {
  const q = input.value.trim();
  if (q === lastQ && !now) return; lastQ = q;
  $('.vs-clr', el).hidden = !input.value;
  $$('.pill', pills).forEach(b => b.setAttribute('aria-pressed', String(fold(b.dataset.q) === fold(q))));
  try { history.replaceState(history.state, '', ROUTE + (q ? '/' + encodeURIComponent(q) : '')); } catch (e) { }
  grid.textContent = ''; drawn = 0; el.scrollTop = 0;
  el.classList.toggle('has-q', !!q);
  if (fold(q).length < 2) { shown = []; meta.innerHTML = q ? '' : 'Un objet, une couleur, une matière, une occasion, en français, en anglais, en espagnol, en arabe ou en darija.'; el.classList.remove('empty'); draw(); return; }
  const r = search(q); shown = r.list;
  if (!shown.length) {
    el.classList.add('empty');
    meta.innerHTML = `<span class="n">Aucune pièce</span> pour « ${esc(q)} ». Essayez un des thèmes ci-dessus.`;
    pills.classList.add('nudge'); setTimeout(() => pills.classList.remove('nudge'), 700);
  } else {
    el.classList.remove('empty');
    const tags = r.understood.filter(t => fold(t) !== fold(q)).map(t => `<b>${esc(cap(IDX.label[t] || t))}</b>`);
    meta.innerHTML = `<span class="n">${shown.length} ${plural(shown.length)}</span>${tags.length ? ` · ${tags.join(' · ')}` : ''}`;
  }
  draw();
}

/* keyboard: ↓ from the field to the results, arrows across the grid, Enter opens, Esc closes */
function cols() { const c = $$('.vs-c', grid); if (c.length < 2) return 1; const t = c[0].offsetTop; let n = 0; for (const x of c) { if (x.offsetTop !== t) break; n++; } return n || 1; }
function onKey(e) {
  const cards = $$('.vs-c', grid), i = cards.indexOf(document.activeElement);
  if (e.key === 'Enter' && document.activeElement === input) { e.preventDefault(); clearTimeout(typeT); run(); if (shown[0]) pick(shown[0].slug); return; }
  if (!/^Arrow/.test(e.key)) return;
  if (document.activeElement === input) { if (e.key === 'ArrowDown' && cards[0]) { e.preventDefault(); cards[0].focus(); } return; }
  if (i < 0) return;
  e.preventDefault();
  const n = cols(), to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + n, ArrowUp: i - n }[e.key];
  if (to < 0) { input.focus(); return; }
  if (to >= cards.length && drawn < shown.length) draw();
  const all = $$('.vs-c', grid); (all[Math.min(to, all.length - 1)] || all[i]).focus();
}

let st = null;   // { pushed, inert: [[el, was]] }
const BEHIND = ['#shift', '#gridPage', '#nav', '#viewBtn', '#bar', '#zoom', '#focus', '#fClose', '#cart'];
function open({ q = '', push = true } = {}) {
  loadWords();
  if (st) { if (q) { input.value = q; run(true); } input.focus(); return; }
  if (!el) make();
  A.closeGroups?.(); A.hideCursor?.();
  if (document.body.classList.contains('cart-open')) $('#cartClose')?.click();
  st = { pushed: false, back: document.activeElement, inert: BEHIND.map(s => $(s)).filter(Boolean).map(x => [x, x.inert]) };
  st.inert.forEach(([x]) => x.inert = true);
  const h = ROUTE + (q ? '/' + encodeURIComponent(q) : '');
  if (push) { history.pushState({ vs: 1 }, '', h); st.pushed = true; } else history.replaceState(history.state, '', h);
  document.body.classList.add('vs-open');
  gsap.killTweensOf(el); el.hidden = false; el.inert = false;
  input.value = q; lastQ = null; run(true);
  if (RM) gsap.set(el, { clipPath: 'none' });
  else {
    gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .8, ease: 'expo.inOut', clearProps: 'clipPath' });
    setTimeout(() => { if (st) gsap.set(el, { clearProps: 'clipPath' }); }, 1000);   // a tab without animation frames still ends up open
    gsap.from([$('.vs-h', el), $('.vs-field', el)], { y: 30, opacity: 0, duration: .8, ease: 'power3.out', stagger: .06, delay: .3, clearProps: 'transform,opacity' });
    gsap.from($$('.pill', pills), { y: 14, opacity: 0, duration: .5, ease: 'back.out(2)', stagger: .03, delay: .5, clearProps: 'transform,opacity' });
  }
  input.focus({ preventScroll: true });
  setTimeout(() => { if (st) input.focus({ preventScroll: true }); }, 60);   // iOS keeps the keyboard only for a focus inside the tap
}
function close({ fromHistory = false, then = null } = {}) {
  if (!st) return;
  const s = st; st = null;
  s.inert.forEach(([x, was]) => x.inert = was);
  document.body.classList.remove('vs-open');
  el.inert = true;
  const done = () => { if (st) return; el.hidden = true; gsap.set(el, { clearProps: 'clipPath' }); };
  if (RM) done(); else { gsap.to(el, { clipPath: 'inset(100% 0 0 0)', duration: .6, ease: 'expo.inOut', onComplete: done }); setTimeout(done, 750); }
  const after = () => { if (then) then(); else s.back?.focus?.({ preventScroll: true }); };
  if (fromHistory) { after(); return; }
  if (s.pushed) {   // Back takes the search off the history, then the piece (if any) opens on a clean address
    let fired = false;
    const go = () => { if (fired) return; fired = true; removeEventListener('popstate', go); after(); };
    addEventListener('popstate', go); setTimeout(go, 400);
    ignoreNextPop = true; history.back();
  } else { history.replaceState(null, '', A.isGrid ? '#/boutique' : '#/'); after(); }
}
function pick(slug) {
  close({ then: () => setTimeout(() => {
    try { A.focusOn(slug); } catch (e) { location.hash = '#/p/' + slug; }
    if (!A.open) location.hash = '#/p/' + slug;
  }, RM ? 0 : 120) });
}

/* ───────── wiring ───────── */
let ignoreNextPop = false;
function loupe() {
  if ($('#searchBtn')) return $('#searchBtn');
  const b = document.createElement('button');
  b.id = 'searchBtn'; b.type = 'button'; b.className = 'loupe'; b.setAttribute('aria-label', 'Rechercher');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M15.4 15.4L21 21" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>';
  $('#nav').insertBefore(b, $('#bagBtn')); return b;
}
function init() {
  A = window.VHapp;
  const b = loupe();
  b.addEventListener('click', () => open());
  ['pointerenter', 'pointerdown', 'focus'].forEach(ev => b.addEventListener(ev, loadWords, { once: true, passive: true }));
  (window.requestIdleCallback ? f => setTimeout(() => requestIdleCallback(f, { timeout: 3000 }), 6000) : f => setTimeout(f, 6000))(loadWords);   // after the opening has played
  // the loupe sits just left of « Sélection », whose width changes with its count
  const bag = $('#bagBtn'), fit = () => document.documentElement.style.setProperty('--bagw', bag.offsetWidth + 'px');
  fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(bag);
  addEventListener('keydown', e => {
    if (st && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); return; }
    if (st && (e.key === 'Enter' || /^Arrow/.test(e.key))) { onKey(e); if (/^Arrow/.test(e.key)) e.stopImmediatePropagation(); return; }   // handled here, so the field never pans behind the search
    if (!st && (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && !document.body.classList.contains('ov-open')) { e.preventDefault(); open(); }
  }, true);
  addEventListener('popstate', () => {
    if (ignoreNextPop) { ignoreNextPop = false; return; }
    const on = location.hash.startsWith(ROUTE);
    if (st && !on) close({ fromHistory: true });
    else if (!st && on) open({ q: decodeURIComponent(location.hash.slice(ROUTE.length + 1)), push: false });
  });
  if (firstHash.startsWith(ROUTE)) loadWords();
  if (firstHash.startsWith(ROUTE)) setTimeout(() => open({ q: decodeURIComponent(firstHash.slice(ROUTE.length + 1)), push: false }), 80);
  window.VHsearch = { open, close, search: q => search(q).list.map(p => p.slug), fold, words };
}
addEventListener('vh:ready', init, { once: true });
})();
