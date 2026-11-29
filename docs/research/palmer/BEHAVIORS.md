# palmer-dinnerware.com · what makes it feel the way it does

Studied 29 Nov 2026 with headless Chrome at 1440x900 and 390x844 (cookies rejected).
Reference only: we take the interaction model and the craft, never their photos, name, copy or code.

## Stack
Webflow + jQuery, GSAP 3.15 (Draggable, InertiaPlugin, Flip, SplitText, ScrollTrigger, Observer),
Lenis 1.1.5 smooth scroll. The plate field is plain DOM (no canvas, no WebGL). One class, `Home`,
drives everything.

## Tokens
- Paper `#f5f6ee` (rgb 245,246,238), ink `#222`.
- One sans, TWK Lausanne 300 / 400 / 500. UI text 12px, buttons weight 500. Collection titles very
  large (about 90px), tight, weight 400.
- Buttons are split in two: a text block + a 36x36 square icon block, radius 3px. Dark: fill `#222`,
  text `#f5f6ee`. Light: 1px hairline outline on paper.
- Shadows are baked into the product photos (soft, below-right), never CSS.

## Motion vocabulary
- Most moves: 0.5 s `power2.out`. Pops and labels: `back.out(1.7)`. View changes and Flip: `cubic.inOut`
  about 1 s. A few `expo.inOut` for big reveals.
- Button hover: the label is doubled and rolls up one line (SplitText chars, staggered), the icon
  block stays still.

## Interaction model
1. **Experience field (default).** Products laid out at their real relative size (a bowl is visibly
   smaller than a dinner plate) on a staggered grid: columns alternate a half-step offset. The field
   is draggable in both axes with inertia (throw and glide), wraps around so it never ends, and the
   mouse wheel pans it too. Bottom right: "Drag to explore" hint + zoom minus / plus round buttons.
2. **Hover a piece.** A small dark label appears next to it: `+ Name`, 11-12px, `#222` fill, paper text,
   radius 2px. No scale jump on the piece.
3. **Click a piece = focus.** The field shifts right; a left panel (about 30% width, hairline right
   border) slides in with the collection name huge at top-left, the piece large in the middle, a
   vertical column of square thumbnails (hairline boxes) for the other pieces of the collection,
   the piece's size line at the bottom ("Bowl ⌀ 12.5") and a split CTA "explore collection →".
   The wheel scrolls the panel through the collection's pieces, snapping. A square ✕ on the panel
   edge closes it (Escape too).
4. **Top centre toggle.** Split button (dots icon + "experience view" / "grid view"). Grid view:
   Flip-animates every piece into a 3-column grid of hairline cards (square, piece centred) with
   "Name ........ N Products" under each card; hover shows a dark split "explore →" in the card corner.
5. **Bottom centre bar.** Split buttons "menu" and "filter". Menu expands in place into pills
   (`✕`, `+ collections`, `about`, `contact`). Filter opens size range + type + colour chips; the field
   re-flows with Flip when a filter applies.
6. **Phone.** Same field, smaller pieces, touch drag with inertia, bottom bar keeps menu + filter, the
   view toggle becomes a single square icon top-right.

## What to take for Vogue Home
- The real-size field with inertia and wrap, the hover label, the focus panel, the view toggle with
  Flip, the split buttons with rolling labels, the calm paper and the restraint.
- What to do better: their wheel hijack fights trackpads, the filter is hidden, and there is no
  price, no buying path in the field. Vogue Home should keep the price on the label and let a piece go
  to the selection from the focus panel in one tap.
