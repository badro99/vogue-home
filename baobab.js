/* Vogue Home · « Le mur Baobab »
   The shop's Baobab wall, as it stands in the showroom: three marble arches, four lit shelves each, the candles where they sit.
   The wall comes on arch by arch; a shelf opens its family in the product sheet. Geometry lives in img/baobab/wall.json
   (fractions of the wall photograph), the shelves are products of the « baobab » collection (p.wall = 'l1' … 'r4').
   Registered as an overlay for extras.js (window.VHov.baobab). */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ARCH = ['Arche de gauche', 'Arche du milieu', 'Arche de droite'];
const SHELF = ['étagère du haut', 'deuxième étagère', 'troisième étagère', 'étagère du bas'];
let GEO = null;
const geo = () => GEO || (GEO = fetch('img/baobab/wall.json?v=1').then(r => r.json()));
const pct = v => (v * 100).toFixed(3) + '%';
const where = id => `${ARCH['lmr'.indexOf(id[0])]} · ${SHELF[+id[1] - 1]}`;

(window.VHov = window.VHov || {}).baobab = ({ frame, splitWords, A, close, focusShelf }) => {
  const el = frame('baobab', 'Le mur Baobab');
  const ps = Object.values(A.P).filter(p => p.wall);
  const byWall = Object.fromEntries(ps.map(p => [p.wall, p]));
  el.insertAdjacentHTML('beforeend', `<div class="bb">
    <header class="bb-h"><p class="k">Baobab Collection</p><h2 class="q">Le mur Baobab</h2>
      <p class="bb-l">Trois arches, douze étagères. Choisissez la vôtre.</p></header>
    <div class="bb-scroll"><div class="bb-wall"></div></div>
    <div class="bb-pager" aria-hidden="true"><i></i><i></i><i></i></div>
    <p class="bb-cap" aria-live="polite"><b></b><span></span></p>
    <p class="bb-foot">Bougies et diffuseurs Baobab Collection, à voir au showroom, avenue Youssef Ibn Tachfine, Tanger.</p>
  </div>`);
  const wall = $('.bb-wall', el), scroller = $('.bb-scroll', el), cap = $('.bb-cap', el);
  let ready = null;

  ready = geo().then(G => {
    wall.style.setProperty('--ar', G.w / G.h);
    wall.style.setProperty('--pitch', (1 / ((G.arches[1].x0 - G.arches[0].x0) * 1.02)).toFixed(3));   // phone: one arch and its gap per 86vw
    wall.innerHTML = `<img class="bb-base" src="${G.src}" alt="" draggable="false">` +
      G.arches.map((a, i) => `<img class="bb-lit" data-a="${i}" src="${G.src}" alt="" draggable="false" style="clip-path:inset(0 ${pct(1 - a.x1)} 0 ${pct(a.x0)})">
        <span class="bb-snap" style="left:${pct(a.x0)};width:${pct(a.x1 - a.x0)}"></span>`).join('') +
      `<span class="bb-word" style="left:${pct(G.word[0])};top:${pct(G.word[1])}">Baobab</span>` +
      G.arches.map((a, i) => a.shelves.map((y, j) => {
        const id = 'lmr'[i] + (j + 1), p = byWall[id]; if (!p) return '';
        const top = j ? a.shelves[j - 1] + G.thick : a.top;                 // the space above this shelf
        const ix0 = a.x0 + a.inset, ix1 = a.x1 - a.inset;
        return `<button class="bb-shelf" data-id="${id}" data-a="${i}" style="left:${pct(ix0)};width:${pct(ix1 - ix0)};top:${pct(top)};height:${pct(y - top)}" aria-label="${p.name}, ${where(id)}">
          <img class="bb-grp" src="${p.img.src}" alt="" draggable="false">
          <i class="bb-led" style="--y:${pct(G.thick / (y - top))}"></i></button>`;
      }).join('')).join('');
    const shelves = $$('.bb-shelf', wall);
    const say = b => { if (!b) { cap.classList.remove('on'); return; } const p = byWall[b.dataset.id]; $('b', cap).textContent = p.name; $('span', cap).textContent = where(b.dataset.id); cap.classList.add('on'); };
    const hot = b => {
      shelves.forEach(s => s.classList.toggle('dim', !!b && s !== b));
      shelves.forEach(s => s.classList.toggle('on', s === b));
      say(b);
    };
    shelves.forEach(b => {
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hot(b); });
      b.addEventListener('focus', () => hot(b));
      b.addEventListener('blur', () => hot(null));
      b.onclick = () => { const p = byWall[b.dataset.id]; close(() => A.focusOn(p.slug)); };
    });
    wall.addEventListener('pointerleave', () => hot(null));
    return { G, shelves, hot };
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
    const { shelves, hot } = await ready;
    const one = scroller.scrollWidth > scroller.clientWidth + 4;   // phone: arches in a row you swipe
    gsap.set($$('.bb-lit', wall), { opacity: 0 });
    gsap.set($$('.bb-grp', wall), { opacity: RM ? 1 : .85, y: RM ? 0 : 12 }); gsap.set(shelves, { filter: RM ? 'none' : 'brightness(.62)' });
    if (!RM) {
      gsap.from(splitWords($('.q', el)), { yPercent: 110, duration: .8, ease: 'power4.out', stagger: .04, delay: .3 });
      gsap.from($$('.bb-l, .bb-foot', el), { opacity: 0, y: 14, duration: .7, stagger: .1, delay: .5 });
    }
    const target = shelf && shelves.find(s => s.dataset.id === shelf);
    if (one) {
      const i = target ? +target.dataset.a : 0;
      scroller.scrollLeft = i / 2 * (scroller.scrollWidth - scroller.clientWidth);
      pager.forEach((p, k) => p.classList.toggle('on', k === i));
      light(i, .9);
    } else [0, 1, 2].forEach(i => light(i, .9 + i * .25));
    if (target) setTimeout(() => { hot(target); target.focus({ preventScroll: true }); }, RM ? 0 : 2200);
  };
  return el;
};
})();
