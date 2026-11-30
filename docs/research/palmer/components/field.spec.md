# Field (experience view) · spec

Measured on palmer-dinnerware.com, 30 Nov 2026, 1440x900 and 390x844 (computed styles, CDP frame recordings, their shipped script read for constants). Vogue Home keeps its own pieces, names, fonts and colours; only geometry, physics and timing are matched.

Interaction model: pointer drag + wheel pan + discrete zoom, bounded (NOT infinite), with a CSS ease on every position update.

## Geometry
| | Palmer 1440 | Vogue rule |
|---|---|---|
| ground | #f5f6ee flat, no texture | `--paper` flat ivory, no texture |
| cell | 288x288 = 20vw, every item the same cell | 20vw desktop, 50vw phone |
| column gap | 80px = 5.556vw, row gap 80px | same vw; phone 0 |
| section padding | 0 144px (10vw) | same |
| stagger | every other column starts half a cell lower (+144px) | same |
| columns | 14 for 228 items | 8 for 36 (field ratio near the screen ratio); phone 5 |
| real size | baked into each square photo (17 cm bowl ≈ 43% of the cell) | object max dimension = cell × f(cm): `f = cm <= 30 ? cm × .0255 : min(.95, .765 + (cm − 30) × .004)`; our img/f variants carry a .14 shadow pad per side |

## Drag
- GSAP Draggable type x,y, inertia, throwResistance 8000 desktop / 1000 touch, edgeResistance .9.
- Bounds: minX = vw − W + 50, maxX = −vw/10, minY = vh − H − vw/10, maxY = −vw/10 (0 on touch).
- The section carries `transition: transform .6s cubic-bezier(.33,1,.68,1)`: every move is eased, which is the soft lag you feel. Removed during zoom/intro, put back 100–550 ms after.
- Wheel: `preventDefault`, accumulate deltaX/Y, next frame move by −delta with lerp .8 (power2.out), clamp to bounds.
- The "Drag to explore" hint fades on the first dragstart or wheel.

## Proximity swell (desktop only)
mousemove throttled to 100 ms. For every item: d = distance from cursor to item centre. d < 350 → scale 1 + (1 − d/350) × .15, 0.6 s power3. Else scale 1, 1 s power3.

## Cursor label
- Fixed div, z top, pointer-events none, `padding 3px 6px; border-radius 3px; font 12px/16.8px weight 300`, dark fill, paper text, a 12px "+" svg then the name. Palmer shows the collection; Vogue shows the piece name.
- Sits at `translate(6%, 140%)` from the pointer, i.e. just below-right. Follows with lag: 25% of a jump after 16 ms, 72% after 100 ms, settled by ~600 ms (≈ gsap .5 s power3.out).
- Opacity transition .2 s; 1 over an item, 0 elsewhere and while dragging.

## Zoom
- Three levels: scale .3 / .5 / 1 (wrapper 335 / 200 / 100 vw×vh), start at 1.
- − / + : 36px circles, 1px #a1a19c border, paper fill, opacity .5 when disabled, transition .25 s. Each step 1.5 s expo.inOut, inputs locked 1.6 s.
- Hint "Drag to explore": 4-arrow icon + 12px text, gap 24, bottom 24 right 36.

## Intro (first load)
1. t=0 wrapper at scale .5 (twice the area visible), every image at scale 0.
2. t≈.25 s images in view pop to scale 1, back.out .5 s, random order spread over 1.5 s.
3. t=2 s wrapper scales .5 → 1 over 2 s expo.inOut.
4. last .5 s: view toggle, bottom bar, zoom group rise from y+ and fade in, 1 s cubic.inOut, stagger .2.
Items outside the view pop in as they enter (lazy).

## Phone (390)
Cell 195 = 50vw, no gaps, 5 columns, toggle becomes a 36px icon at top right, bar stays bottom centre.
