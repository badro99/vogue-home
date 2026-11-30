# Grid view · spec

Interaction model: click the top toggle; page becomes a normal scrolling page; each collection card is a horizontal draggable carousel.

## Transition field → grid
- Field items shrink to scale 0 (≈ .5 s, random order), wrapper fades, bar collapses to the menu button only (filter and zoom fade).
- Heading lines rise (split lines), paragraph fades, cards appear: item images scale 0 → 1 back.out .8 s stagger .1 as they enter; card borders animate from transparent to their colour (1 s, stagger .3, delay .5).
- Back: grid fades, field items pop back random (back.out, stagger amount .5 from random).

## Layout (1440)
- Heading: 120px weight 300, lh 108px, ls −.04em, margin-left −8.4px, at y 162, two lines. Vogue: "Explorez l’art de recevoir" in Bodoni Moda 400.
- Paragraph: 13.5px/18.9px weight 400, ls −.02em, width ≈336px, at y 426.
- Grid: from y 566, 3 columns of 462px, padding 0 15px, gap 36px 12px.
- Card: square, radius 9px, 1px rgba(150,150,145,.93) border, overflow hidden. Inside, a row of slides each the card size; image 80% of the slide, centred.
- Card drag: horizontal, inertia, edgeResistance .9, snaps one slide per gesture in the drag direction. Scrollbar: 5px bar at the card bottom (#ccc track, #888 thumb at 1/n width), visible while dragging, fades 2 s after.
- Info row under the card (margin-top ≈12): name 18px weight 300 ls −.03em left, "6 pièces" 18px right.
- Hover a card: dark split "explore →" (36px) slides in at top 15 right 15; cursor label shows "+ Collection".

## Phone
2 columns → Palmer uses 1 column of full-width cards with a "Drag for more" pill (12px, padding 6px 8px, radius 100px) on each card.
