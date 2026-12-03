/* Vogue Home · « Le mur Baobab »
   The shop's Baobab wall, as it stands in the showroom: three marble arches, four lit shelves each, the candles where they sit.
   The wall comes on arch by arch; every candle on it is its own product and opens its own sheet. Geometry lives in
   img/baobab/wall.json (fractions of the wall photograph); a shelf holds the « baobab » products whose p.wall names it
   ('l1' … 'r4'), left to right in catalogue order, each scaled by its cm against the tallest on the shelf.
   Registered as an overlay for extras.js (window.VHov.baobab). */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ARCH = ['Arche de gauche', 'Arche du milieu', 'Arche de droite'];
const SHELF = ['étagère du haut', 'deuxième étagère', 'troisième étagère', 'étagère du bas'];
let GEO = null;
const geo = () => GEO || (GEO = fetch('img/baobab/arches.json?v=1').then(r => r.json()));
const pct = v => (v * 100).toFixed(3) + '%';
const U = window.VHurl;   // the addresses (url.js)
const where = id => `${ARCH['lmr'.indexOf(id[0])]} · ${SHELF[+id[1] - 1]}`;

(window.VHov = window.VHov || {}).baobab = ({ frame, splitWords, A, close, focusShelf }) => {
  const el = frame('baobab', 'Le mur Baobab');
  const ps = Object.values(A.P).filter(p => p.wall);
  const byWall = {}; ps.forEach(p => (byWall[p.wall] = byWall[p.wall] || []).push(p));
  el.insertAdjacentHTML('beforeend', `<div class="bb">
    <header class="bb-h"><p class="k">Distributeur exclusif · Nord du Maroc</p>
      <h2 class="q">Baobab</h2><p class="bb-sub">Collection</p>
      <p class="bb-l">Les bougies et diffuseurs de la maison bruxelloise, tels qu’ils se tiennent sur le mur du showroom. Touchez une bougie pour l’ouvrir.</p></header>
    <div class="bb-scroll"><div class="bb-wall"></div></div>
    <div class="bb-pager" aria-hidden="true"><i></i><i></i><i></i></div>
    <p class="bb-cap" aria-live="polite"><b></b><span></span></p>
    <ul class="bb-facts"><li><b>Exclusivité</b><span>seul distributeur du Nord du Maroc</span></li><li><b>${ps.filter(p => !A.VARLEAD?.[p.slug] || A.VARLEAD[p.slug] === p.slug).length} modèles</b><span>bougies, diffuseurs et coffrets</span></li><li><b>Au showroom</b><span>avenue Youssef Ibn Tachfine, Tanger</span></li></ul>
    <section class="bb-all" aria-label="Toute la collection Baobab">
      <header class="bb-ah"><h3>Toute la collection</h3><p class="bb-n"></p></header>
      <div class="bb-kinds" role="group" aria-label="Type"></div>
      <div class="pgrid bb-grid"></div>
    </section>
  </div>`);
  {   // under the wall, every Baobab piece in a grid, sorted by kind: candles, diffusers, the rest
    const KIND = p => /^Diffuseur/.test(p.name) ? 'diffuseurs' : /^Bougie/.test(p.name) ? 'bougies' : 'autres';
    const lead = s => (A.VARLEAD || {})[s];   // the sizes of one candle are one card; its page has the others
    const all = ps.filter(p => !lead(p.slug) || lead(p.slug) === p.slug).sort((a, b) => ['bougies', 'diffuseurs', 'autres'].indexOf(KIND(a)) - ['bougies', 'diffuseurs', 'autres'].indexOf(KIND(b)));
    const kinds = ['bougies', 'diffuseurs', 'autres'].filter(k => all.some(p => KIND(p) === k));
    const grid = $('.bb-grid', el), n = $('.bb-n', el), bar = $('.bb-kinds', el);
    grid.innerHTML = all.map(p => `<a class="pt" href="${U.href('p', p.slug)}" data-s="${p.slug}" data-k="${KIND(p)}"><span class="ph"><img alt="" src="${A.F[p.slug].src}" loading="lazy" draggable="false"></span><span class="pi"><span class="nm">${p.name}</span><span class="pr">${A.money(p.price)}</span>${lead(p.slug) ? `<span class="vc">${A.varCount(p)} ${A.varWord(p)}</span>` : ''}</span></a>`).join('');
    $$('.pt img', grid).forEach(im => A.place?.(im, im.closest('.pt').dataset.s, .66));
    bar.innerHTML = `<button class="pill light" data-k="" aria-pressed="true">tout</button>` + kinds.map(k => `<button class="pill light" data-k="${k}" aria-pressed="false">${k} <b>${all.filter(p => KIND(p) === k).length}</b></button>`).join('');
    const count = () => { n.textContent = $$('.pt', grid).filter(a => !a.hidden).length + ' pièces'; };
    $$('[data-k]', bar).forEach(b => b.onclick = () => { const k = b.dataset.k; $$('[data-k]', bar).forEach(x => x.setAttribute('aria-pressed', x === b)); $$('.pt', grid).forEach(a => a.hidden = !!k && a.dataset.k !== k); count(); });
    $$('.pt', grid).forEach(a => a.onclick = e => { e.preventDefault(); close(() => A.focusOn(a.dataset.s)); });   // the card carries its piece in data-s
    count();
  }
  const wall = $('.bb-wall', el), scroller = $('.bb-scroll', el), cap = $('.bb-cap', el);
  let ready = null;

  ready = geo().then(G => {
    wall.style.setProperty('--ar', G.w / G.h);
    wall.style.setProperty('--pitch', (1 / ((G.arches[1].x0 - G.arches[0].x0) * 1.02)).toFixed(3));   // phone: one arch and its gap per 86vw
    wall.innerHTML = `<img class="bb-base" src="${G.src}" alt="" draggable="false">` +
      G.arches.map((a, i, A) => `<img class="bb-lit" data-a="${i}" src="${G.src}" alt="" draggable="false" style="clip-path:inset(-120px ${i < 2 ? pct(1 - (a.x1 + A[i + 1].x0) / 2) : '-120px'} -120px ${i ? pct((A[i - 1].x1 + a.x0) / 2) : '-120px'})">
        <span class="bb-snap" style="left:${pct(a.x0)};width:${pct(a.x1 - a.x0)}"></span>`).join('') +
      `<p class="bb-sign" style="left:${pct(G.sign[0])};top:${pct(G.sign[1])}" aria-hidden="true"><b>Baobab</b><span>Collection</span></p>` +
      G.arches.map((a, i) => a.shelves.map((y, j) => {
        const id = 'lmr'[i] + (j + 1), row = byWall[id]; if (!row) return '';
        const top = j ? a.shelves[j - 1] + G.thick : a.top;                 // the space above this shelf
        const ix0 = a.x0 + a.inset, ix1 = a.x1 - a.inset;
        // one row of pieces, bottom-aligned: the tallest takes H of the shelf height, the row stays inside 94 % of its width
        const ar = (ix1 - ix0) * G.w / ((y - top) * G.h), tall = Math.max(...row.map(p => p.cm)), gap = .05;
        const ent = row.map(p => ({ p, rel: p.cm / tall, w: p.img.w, h: p.img.h }));
        const H = Math.min(.88, .94 * ar / (ent.reduce((s, e) => s + e.rel * e.w / e.h, 0) + gap * (ent.length - 1)));
        const sz = e => `height:${(e.rel * H * 100).toFixed(2)}%;aspect-ratio:${e.w}/${e.h}`;
        return `<div class="bb-shelf" data-id="${id}" data-a="${i}" style="left:${pct(ix0)};width:${pct(ix1 - ix0)};top:${pct(top)};height:${pct(y - top)}">
          <div class="bb-row" style="gap:${(gap * H / ar * 100).toFixed(2)}%">${ent.map(e =>
            `<button class="bb-pc" data-slug="${e.p.slug}" style="${sz(e)}" aria-label="${e.p.name}, ${where(id)}"><img class="bb-grp" src="${e.p.img.src}" alt="" draggable="false"></button>`).join('')}</div>
          <i class="bb-led" style="--y:${pct(G.thick / (y - top))}"></i></div>`;
      }).join('')).join('');
    const shelves = $$('.bb-shelf', wall), pieces = $$('.bb-pc', wall);
    const say = b => { if (!b) { cap.classList.remove('on'); return; } $('b', cap).textContent = A.P[b.dataset.slug].name; $('span', cap).textContent = where(b.closest('.bb-shelf').dataset.id); cap.classList.add('on'); };
    const hot = b => {   // one candle: it rises, its shelf glows, the rest of the wall steps back
      const sh = b?.closest('.bb-shelf');
      shelves.forEach(s => { s.classList.toggle('dim', !!b && s !== sh); s.classList.toggle('on', s === sh); });
      pieces.forEach(x => { x.classList.toggle('on', x === b); x.classList.toggle('dim', !!b && x !== b && x.closest('.bb-shelf') === sh); });
      say(b);
    };
    pieces.forEach(b => {
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hot(b); });
      b.addEventListener('focus', () => hot(b));
      b.addEventListener('blur', () => hot(null));
      b.onclick = () => close(() => A.focusOn(b.dataset.slug));
    });
    wall.addEventListener('pointerleave', () => hot(null));
    return { G, shelves, pieces, hot };
  });

  // phone: one arch per screen; the pager follows, and an arch lights as it arrives
  const pager = $$('.bb-pager i', el);
  scroller.addEventListener('scroll', () => {
    const w = scroller.scrollWidth - scroller.clientWidth; if (w <= 0) return;
    const i = Math.round(scroller.scrollLeft / w * 2);
    pager.forEach((p, k) => p.classList.toggle('on', k === i));
    light(i);
  }, { passive: true });
  const lit = new Set();
  function light(i, delay = 0) {
    if (lit.has(i)) return; lit.add(i);
    const a = $(`.bb-lit[data-a="${i}"]`, wall), sv = $$(`.bb-shelf[data-a="${i}"]`, wall), sh = sv.map(s => $('.bb-grp', s));
    const base = $('.bb-base', wall), all = lit.size === 3;   // once the three arches are on, the wall between them comes up too
    if (RM) { gsap.set(a, { opacity: 1 }); gsap.set(sv, { filter: 'brightness(1)' }); gsap.set(sh, { opacity: 1, y: 0 }); if (all) gsap.set(base, { filter: 'none' }); return; }
    gsap.to(a, { opacity: 1, duration: 1.1, ease: 'power2.out', delay });
    gsap.to(sv, { filter: 'brightness(1)', duration: 1.1, ease: 'power2.out', delay });
    gsap.to(sh, { y: 0, opacity: 1, duration: .8, ease: 'power3.out', stagger: .03, delay: delay + .35 });
    if (all) gsap.to(base, { filter: 'brightness(.95) saturate(.97)', duration: 1.4, ease: 'power2.inOut', delay: delay + .5 });
  }

  el._enter = async (shelf) => {
    const { shelves, pieces, hot } = await ready;
    const one = scroller.scrollWidth > scroller.clientWidth + 4;   // phone: arches in a row you swipe
    gsap.set($$('.bb-lit', wall), { opacity: 0 });
    gsap.set($$('.bb-grp', wall), { opacity: RM ? 1 : .85, y: RM ? 0 : 12 }); gsap.set(shelves, { filter: RM ? 'none' : 'brightness(.62)' });
    if (!RM) {
      gsap.from(splitWords($('.q', el)), { yPercent: 110, duration: .8, ease: 'power4.out', stagger: .04, delay: .3 });
      gsap.from($$('.bb-l, .bb-facts li', el), { opacity: 0, y: 14, duration: .7, stagger: .1, delay: .5 });
    }
    // a candle's slug, or a shelf id from an older link (its first candle)
    const oldShelf = shelf && shelves.find(s => s.dataset.id === shelf);
    const target = shelf ? pieces.find(b => b.dataset.slug === shelf) || (oldShelf && $('.bb-pc', oldShelf)) || null : null;
    if (one) {
      const i = target ? +target.closest('.bb-shelf').dataset.a : 0;
      scroller.scrollLeft = i / 2 * (scroller.scrollWidth - scroller.clientWidth);
      pager.forEach((p, k) => p.classList.toggle('on', k === i));
      light(i, .9);
    } else [0, 1, 2].forEach(i => light(i, .9 + i * .25));
    if (target) setTimeout(() => { hot(target); target.focus({ preventScroll: true }); }, RM ? 0 : 2200);
  };
  return el;
};
})();
