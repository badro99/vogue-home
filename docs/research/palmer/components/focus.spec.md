# Focus (click a piece) · spec

Interaction model: click-driven open, wheel/drag-driven vertical carousel inside, click-outside / ✕ / Escape close.

## Layout at rest (1440x900)
- The field wrapper moves right by 60% of the viewport (x = 864) and gains `border-left: 1px solid ink` (the divider). It stays visible and inert.
- Panel = the 864px left of the divider, paper ground.
- Title: collection name, 120px weight 300, line-height 108px (.9), letter-spacing −.04em, top 90px, left 8px padding, under the logo. Vogue: Bodoni Moda 400 at the same metrics.
- Carousel: a column centred in the panel, `padding-top: 180px`; every slide a 576px square (40vw); the clicked piece first, then the rest of its collection. Wheel and vertical drag move it with snap points every 576px.
- Thumbnails ("markee"): left 16px, a vertical stack of 84px squares, radius 4px, 1px #a1a19c border (active: ink), starting y≈498, gap 12px, runs off the bottom. Click = go to that slide.
- Context line: bottom band 90px tall, 13.5px weight 400, ls −.02em, at x≈125: "Bowl ⌀ 17". Vogue: piece name · size · price.
- CTAs: bottom band right, 15px from the divider: dark split button "explore collection →" 36px. Vogue: dark "ajouter à la sélection +" and light "toute la collection →".
- Close: 48px square, 1px ink border, paper fill, centred on the divider (left = 60vw − 24, top 50% − 24).

## Open timeline (ms from click)
- 0–100: drag off, swell off, label hidden.
- 100–600: view toggle, bottom bar, zoom group slide down 50px and fade, .5 s cubic.in.
- 0–1500: wrapper x 0 → 60vw, custom expo.inOut shifted .1 (fast start).
- 0–1200: the clicked image Flips from its cell into slide 1 (scale up), power4.inOut, z on top.
- 500: title letters rise from below, staggered (SplitText chars, yPercent 100 → 0).
- 1000: the other slides of the collection pop in, scale 0 → 1, back.out, delay .5.
- 1500: thumbnails + context fade in .5 s; ✕ pops scale 0 → 1 back.out .5 s; CTAs rise from yPercent 100, stagger .1.

## Close timeline
Panel content and title slide out left with the wrapper returning to x 0 (≈1.1 s), the focused image Flips back to its cell, then the toggle / bar / zoom come back (rise + fade). Mousedown outside the panel parts also closes.

## Phone
Panel = full screen (wrapper xPercent 100), title ~48px at top 64, ✕ 36px at top right replacing the toggle, image full width, context under it, CTAs in a bottom bar with a hairline above.
