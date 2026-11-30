# Chrome (logo, view toggle, bottom bar) · spec

- Logo: top-left, x 15, y 28, ~90×35. Vogue: VH ring + VOGUE HOME.
- View toggle, top centre, y 54, 48px tall: a 48px icon square (dots: grid icon in field, scattered dots in grid) + a text box `padding 12px; radius 4px; border 1px #a1a19c; paper fill; 12px weight 500`. Label rolls letter by letter on hover (two stacked copies, chars staggered). Phone: icon only, 36px, top right.
- Bottom bar, centre, bottom 18px, 36px tall:
  - "menu": dark icon square 36 + dark text box. Opens in place: the menu button turns into a dark 36px circle ✕, then dark pills "+ collections", "about", "contact" (Vogue: "+ collections", "la maison", "nous écrire"). Width transition .5 s.
  - "filter": light outlined icon square + text box. Opens in place: light outlined circle ✕, then light outlined pills with a trailing "+" (Palmer: color +, type +, ⌀ size +; Vogue: one pill per collection, active = dark). Pills pop in from below with a small bounce.
  - Only one group open at a time.
- Buttons: 12px, weight 500 labels, radius 3–4px, the label is doubled and rolls up per character on hover.
