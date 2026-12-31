---
name: Jason Li
description: Three pages under one night sky. A name, one line of work, and the site's own painted globe rising from the foot of every page; on Home the globe is live and a visitor turns it, and its pins open the photographs taken there.
colors:
  ink: "oklch(0.135 0.02 265)"
  ink-deep: "oklch(0.105 0.016 265)"
  ink-raised: "oklch(0.215 0.034 265)"
  ink-field: "oklch(0.27 0.05 258)"
  halo: "oklch(0.09 0.012 265)"
  sky-mid: "oklch(0.155 0.03 265)"
  sky-low: "oklch(0.205 0.055 265)"
  air: "oklch(0.73 0.12 262)"
  paper: "oklch(0.968 0.006 265)"
  paper-2: "oklch(0.8 0.03 262)"
  paper-3: "oklch(0.68 0.036 262)"
  rule: "oklch(0.31 0.035 265)"
  rule-strong: "oklch(0.53 0.04 265)"
  sand: "oklch(0.85 0.09 82)"
  sand-hi: "oklch(0.91 0.07 84)"
  post: "oklch(0.645 0.2 32)"
  post-hi: "oklch(0.71 0.175 36)"
  label-land: "oklch(0.26 0.04 60)"
  label-sea: "oklch(0.85 0.03 230)"
  label-climate: "oklch(0.11 0.008 165 / 0.75)"
  chart-brass: "oklch(0.8 0.115 84)"
  chart-brass-2: "oklch(0.66 0.095 80)"
  chart-brass-worn: "oklch(0.45 0.06 75)"
typography:
  hero-name:
    fontFamily: "'Young Serif', 'Young Serif Fallback', Georgia, serif"
    fontSize: "clamp(3.25rem, 2.2rem + 4.4vw, 5.75rem)"
    fontWeight: 400
    lineHeight: 0.96
    letterSpacing: "-0.015em"
  page-title:
    fontFamily: "'Young Serif', 'Young Serif Fallback', Georgia, serif"
    fontSize: "clamp(2.5rem, 1.9rem + 2.6vw, 3.75rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.012em"
  row-name:
    fontFamily: "'Young Serif', 'Young Serif Fallback', Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 400
    lineHeight: 1.2
  header-name:
    fontFamily: "'Young Serif', 'Young Serif Fallback', Georgia, serif"
    fontSize: "1.375rem"
    fontWeight: 400
    lineHeight: 1.27
  lead:
    fontFamily: "'Schibsted Grotesk Variable', 'Schibsted Fallback', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "clamp(1.3125rem, 1.9vw, 1.6875rem)"
    fontWeight: 500
    lineHeight: 1.3
  text:
    fontFamily: "'Schibsted Grotesk Variable', 'Schibsted Fallback', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
  text-phone:
    fontFamily: "'Schibsted Grotesk Variable', 'Schibsted Fallback', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
  nav:
    fontFamily: "'Schibsted Grotesk Variable', 'Schibsted Fallback', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 500
    lineHeight: 1.56
  small:
    fontFamily: "'Schibsted Grotesk Variable', 'Schibsted Fallback', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.6
  micro:
    fontFamily: "'Schibsted Grotesk Variable', 'Schibsted Fallback', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.3
rounded:
  none: "0"
spacing:
  hair: "1px"
  page-pad: "clamp(1.25rem, 5vw, 4.5rem)"
  column: "34rem"
  measure: "30rem"
  row-min: "3.5rem"
  target: "2.75rem"
components:
  nav-link:
    textColor: "{colors.paper-2}"
    typography: "{typography.nav}"
    rounded: "{rounded.none}"
    padding: "0 0.875rem"
  nav-link-current:
    textColor: "{colors.paper}"
  contact-row:
    textColor: "{colors.paper}"
    typography: "{typography.row-name}"
    rounded: "{rounded.none}"
    height: "{spacing.row-min}"
    padding: "0.5rem 0"
  keys-hint:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-2}"
    typography: "{typography.small}"
  hover-tag:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.small}"
    rounded: "{rounded.none}"
    padding: "0.25rem 0.5rem 0.3rem"
  viewer-button:
    backgroundColor: "{colors.ink-deep}"
    textColor: "{colors.paper-2}"
    rounded: "{rounded.none}"
    size: "{spacing.target}"
  viewer-button-hover:
    backgroundColor: "{colors.ink-raised}"
    textColor: "{colors.paper}"
---

# Design System: Jason Li

## Overview

**Creative North Star: "Horizon"**

The site is the view from far out: a night sky with a name in it, and the painted globe of every place photographed rising from the foot of the page. One object carries all three pages. **Home** (`/`) is the name large in the sky, "stablecoins @tempo", and the globe, live: a visitor takes hold of it, turns it and zooms it, a pin under the pointer gives its place a name, and pressing a pin opens the photographs taken there. **About** (`/about/`) is one sentence. **Contact** (`/contact/`) is three rows: GitHub, LinkedIn, Email. On About and Contact the globe sits lower and is a still.

There is no Travels page and no list or table of places. The globe's pins are the only way to the photographs, and nothing is drawn around the globe: no ring, no bar, no controls, no legend.

The sky is the one gradient and the globe's rim of air the one glow. Words are a near-white in three steps; a sand lifted from the globe's own deserts marks the page in hand, and nowhere else. The globe keeps its own painted colours and its own serif map lettering; that is globe art and sits outside the page system.

**Key Characteristics:**
- One picture, the site's own globe, and it is the same object on every page: a still that is a real render of the live globe, and on Home the live globe itself in the still's exact view.
- Words never stand over the globe's paint. Where the window is short the page grows instead.
- Two faces: Young Serif for the name, the two page titles and the Contact row names; Schibsted Grotesk for everything read or pressed.
- Paper white in three steps on a blue-black sky; sand only for where you are.
- Square corners, 1px rules, 1.5px square-capped icons.
- Anything drawn over the globe's paint sits on a hard near-black outline.
- The pages are whole from their HTML: no page waits on a script or a stylesheet request to paint.

## Colors

A blue-black sky that lightens toward the ground, a faintly blue paper white in three steps, and one sand. Values are authored in OKLCH in `src/styles/tokens.css`; `src/theme/tokens.ts` holds sRGB hex twins for the three.js side and `scripts/check-tokens.mjs` keeps the two within 1 LSB.

### Sky
- **Sky top** (`ink`): the top of the page's gradient, the ground of the name tag on the globe, `theme-color`.
- **Sky middle** (`sky-mid`) and **Sky foot** (`sky-low`): the gradient's other two stops, at 48% and 100% of the page.
- **Deep** (`ink-deep`): the photo viewer's ground, pin cores.
- **Raised** (`ink-raised`): a photo-viewer button under the pointer.
- **Halo** (`halo`): the hard outline under everything drawn over the paint (the name tag, its leader, pins, route lines) and the outer line of the focus ring.
- **Air** (`air`): the rim of light where the globe meets the sky, always mixed 34% toward clear and cast as a soft shadow of the globe's own silhouette. Used for nothing else.

### Paper
- **Paper** (`paper`): the name, titles, the lead line, the name tag, the focus ring.
- **Paper 2** (`paper-2`): the keyboard hint, header links at rest, the values in Contact's rows, photo-viewer buttons at rest.
- **Paper 3** (`paper-3`): the photo counter, row icons at rest.
- **Rule** (`rule`): a pressed photo-viewer button. Decorative only; never sets text.
- **Region rule** (`rule-strong`): the rule over the photo viewer's caption, the scrollbar thumb.

### Accent
- **Sand** (`sand`): the 2px mark under the page in hand in the header, text selection, the caret.
- **Sand, lit** (`sand-hi`): a header link while it is pressed.

### Globe art (not page colours)
Listed so nobody reaches for them in page UI: `post` and `post-hi` (a marked pin's core), `label-land`, `label-sea`, `label-climate` (map lettering), `chart-brass`, `chart-brass-2`, `chart-brass-worn` (wind roses and rhumb lines), `ink-field` (the sphere before its paint arrives), and the scalar caps `--land-cap-L: 0.66` and `--sea-L: 0.34`. Terrain, monument, town and ship colours live in the shaders and data files.

### Named Rules
**The Sand Rule.** Sand says where you are: the page in hand, and the one mark that points at the globe. Hover, focus and links are expressed in paper, never in sand.

**The One Gradient Rule.** The sky is the only gradient and the rim of air the only glow. No other surface is tinted, blurred or shaded. Both belong to the globe when it is zoomed: the live canvas casts the rim of air itself, and where the globe's edge has climbed out of its box the box's top edge thins into the sky (a mask on the canvas) so the paint never ends on a hard line.

**The Checked Pairs Rule.** `scripts/check-contrast.mjs` asserts the pairs in use, each against both the top of the sky and its foot: `paper` at 7:1; `paper-2` and `paper-3` at 4.5:1; `rule-strong`, `sand` and the focus ring at 3:1. A new pairing is added to that list before it ships.

## Typography

**Display Font:** Young Serif 400 (fallback: Georgia, metric-adjusted as "Young Serif Fallback")
**Body Font:** Schibsted Grotesk Variable (fallback: Arial, metric-adjusted as "Schibsted Fallback", then Helvetica Neue)
**Label/Mono Font:** none. Figures use the grotesque's tabular lining numerals.

**Character:** A serif with weight in its feet for the few things that are names, and a plain grotesque for everything read or pressed. Both are self-hosted (`@fontsource`), `font-display: swap`, preloaded in every page's HTML. `font-synthesis: none`, so there is never a faux bold or italic.

The globe's map lettering (seas, ranges, deserts) is Castoro, loaded from `public/fonts/` by the label shaders. It is part of the painted map, not a page typeface.

### Hierarchy
- **Hero name** (Young Serif, `clamp(3.25rem, 2.2rem + 4.4vw, 5.75rem)`, line-height 0.96, tracking -0.015em): "Jason Li" on Home, the page's `h1`.
- **Page title** (Young Serif, `clamp(2.5rem, 1.9rem + 2.6vw, 3.75rem)`, line-height 1, tracking -0.012em): "About", "Contact".
- **Row name** (Young Serif, 1.75rem; 1.5rem at 560px and below): GitHub, LinkedIn, Email on Contact.
- **Header name** (Young Serif, 1.375rem; 1.125rem at 560px and below): the name in the header of About and Contact, a link home.
- **Lead** (grotesque 500, `clamp(1.3125rem, 1.9vw, 1.6875rem)`, line-height 1.3): "stablecoins @tempo"; About's first sentence.
- **Text** (grotesque 400, 1.125rem, 1.0625rem at 560px and below, line-height 1.5): row values.
- **Nav** (grotesque 500, 1.125rem; 0.9375rem at 560px and below): the header's page links.
- **Small** (0.8125rem): the keyboard hint (line-height 1.4, at most 22rem, balanced), the name tag's first line (600), the photo viewer's caption.
- **Micro** (0.75rem): the name tag's second line.

### Named Rules
**The Two Faces Rule.** Young Serif sets names and titles only, at one weight. Everything else is the grotesque. No third face, no italics, no uppercase transforms, no added letter-spacing; labels are sentence case.

**The Fixed Cell Rule.** Every number is set with `tabular-nums lining-nums` (`.num`, `time`), so a figure that changes (the photo counter) changes in place.

## Layout

**Three documents.** `/` (index.html) is Home, `/about/` About, `/contact/` Contact. They share one stylesheet, `src/pages/pages.css` (tokens, faces, the header and browser surfaces from `global.css`, then the pages' own rules), written into each document at build. Their header and the still of the globe are written into the HTML by `vite.config.ts` (`sitePages`). About has no script; Contact has a 0.7 KB one for the mail link; Home's script (`src/main.tsx`) is the globe.

**The page.** A full-height block (`.hz`): the header, the words in a column at the upper left (34rem plus the page margin, starting `clamp(2rem, 9.5svh, 6.5rem)` under the header), and the globe's box (`.earth`) pinned to the bottom edge, `--rise` tall. The page margin is `clamp(1.25rem, 5vw, 4.5rem)`.

**The globe's box.** The still is wider than the page (`max(118vw, 1500px)`), anchored 46% across, so only its upper curve shows: low at the left under the words, cresting right of centre. On Home the box is 66% of the page's height (56% between 561 and 1023px wide and in short landscape windows; 54% at 560px and below). On About and Contact it is `clamp(13rem, 40svh, 40rem)` (`clamp(11rem, 30svh, 40rem)` on phones).

**Words never over paint.** On Home the words sit left where the curve is still low, and the box height per width keeps them clear. On About and Contact the words' column carries bottom padding equal to the globe's crest plus 1.25rem, so when the words outgrow the window (a short window) the page grows and scrolls instead of the words meeting the globe.

**The header.** The name at the left (absent on Home, where the name is the page's title) and the three page links (Home, About, Contact) at the right on one baseline. It wraps to two rows only when the window is too narrow for both.

**The live globe (Home).** The app's canvas reaches from the foot of the page to its top (`--sky`) and is cut, to the eye and to the pointer, at the top of the globe's room (`--frame-top`, the still's top edge), so at rest the sky above the box is the page's own. It renders the window of one fixed frame (2000 by 1200 CSS px, the frame the still was photographed in, `HORIZON` in `src/theme/choreography.ts`) that it covers, measured every frame from where the page has the still, so the live globe is always drawn exactly where the still is. The canvas starts invisible and fades in over the identical still once the terrain is painted and the monuments, towns and ships are up (420ms; it waits at most 6s for them); after the fade the still turns into a black cut-out that only casts the rim of air. Monuments, towns, ships and the globe's small life are drawn at every graphics level; the lightest level paints the ground more simply and leaves nothing out. Without WebGL2, or for a visitor saving data, the still stays.

**Zoom (Home).** The resting horizon is the middle of the globe's range (`horizonTilt` in `src/theme/choreography.ts`). Zooming out, the view straightens until the whole globe stands in its box as a dome (about 9,800 km across); zooming in, it eases down to the close map (to 1,200, 500 or 300 km across by device tier). Away from rest the still is hidden and the canvas casts the rim of air (`.earth.is-away`); zoomed in past the point where the globe's edge leaves its room, the room's top 24% thins into the sky (`--haze`). Every zoom takes the globe in hand first (next paragraph), so the name is in the header and the line of work is gone before paint could come under them.

**In hand (Home).** Home has two states. At rest the globe is the horizon at the foot of the page and the name stands large in the sky. A press on the globe, a turn, a zoom or a key on its keyboard stop takes it in hand (`.hz.is-focused`, measured by `src/pages/focus.ts`): over 640ms (`t-focus`, `ease-out`) the still, and the live globe drawn on it, rises until its crest stands 28px under the header and comes 60% of the way to the middle of the page; the name scales down and steps up into the header, landing exactly where it stands on About and Contact; the line of work fades out in 240ms. The globe keeps the way it is turned through the move. Escape, a press on the name, a press on the sky, or 0 on the globe's stop sets everything back by the same move, and the view returns to the resting horizon, turned as it was left.

**Between pages.** Where the browser supports it the pages hand over in one cross-document view transition (420ms, `ease-out`): the name travels between the sky and the header, the links hold, the globe rises or sinks in place, the rest cross-fades in 240ms.

**Coarse pointers.** The header's links are 2.75rem tall; Contact's rows are at least 3.5rem; the photo viewer's buttons are 2.75rem squares. On Home the globe takes touch drags (`touch-action: none`) while the page does not scroll, and yields vertical pans when it does.

**Layers.** The name tag over the globe 1; the photo viewer 30.

## Elevation & Depth

Flat, with two named exceptions: the sky's gradient and the globe's rim of air (a `drop-shadow` of the still's own silhouette in `air`; of the live canvas while the globe is zoomed). No panel casts a shadow, nothing is translucent or blurred.

Over the globe's paint, where the background is unpredictable, depth is replaced by outline: the name tag carries a 1px `halo` outline, its leader is a 1.5px paper line over a 3.5px `halo` line, pins sit on a `halo` ring.

`box-shadow` appears once, with zero blur, as a drawing tool: the focus ring's outer line (`0 0 0 5px` in `halo`) so the 2px paper ring holds over paint and photographs.

### Named Rules
**The Hard Outline Rule.** Anything drawn over the paint gets a hard `halo` outline or underlay, never a soft shadow or a scrim.

**The Nothing Around The Globe Rule.** No ring, frame, scale, legend, bar or button is drawn around or over the globe. The one thing over its paint is the name tag of the pin in hand.

## Shapes

Every corner is square. The only round forms are the globe and its pins.

Rules are 1px: `rule-strong` under a link in a sentence and over the photo viewer's caption. The mark under the page in hand is a 2px sand bar.

Icons are one hand: a 20px box, 1.5px `currentColor` stroke, square caps, mitred joins, no fills (`src/ui/icons.tsx` for the app; the pages draw theirs inline). Drawn, never a unicode glyph.

## Components

### Site header
- **Name:** Young Serif 1.375rem, `paper`, a link home; left out on Home, where the page's own name steps into this place while the globe is in hand (a press on it there sets the globe back).
- **Page links:** Home, About, Contact, grotesque 500, `paper-2`; `paper` on hover; `sand-hi` while pressed. The page in hand is `paper` with a 2px `sand` bar under it (`aria-current="page"`; `Highlight` under forced colours).

### Home's words
- **Name:** the hero name, the page's `h1`.
- **Lead:** "stablecoins @tempo", 1.125rem under the name.
- **Keyboard hint:** one small line in `paper-2` on an `ink` tag with a 1px `halo` outline ("Arrow keys change place. Enter opens its photographs. Plus and minus zoom. Escape goes back."), shown only while the globe's keyboard stop has focus. Its room is kept from the start, so nothing moves when it comes up; with the globe in hand it follows the name up, to 20px under the header. Nothing else is written on Home: no count of places and no instruction for the pointer (the owner cut both on 2026-12-31).

### The globe (Home)
- **Turning:** a drag that starts on the globe turns it, with the point taken hold of kept under the pointer; the cursor is `grab`, then `grabbing`. A drag that starts in the sky does nothing. While the page is lifting the globe it keeps the way it is turned: only the pointer's own movement turns it.
- **In hand:** any press, turn, zoom or key on the globe brings it up into the page (Layout, "In hand"). In that state the name in the header and the bare sky are the way back (cursor `pointer` on the name), with Escape.
- **Zooming:** the wheel or a two-finger scroll over the globe, a pinch (trackpad or touch) and a double click zoom about the point under the pointer; a double click on the sky returns to the resting horizon. Where the page itself scrolls, the plain wheel stays the page's and a pinch still zooms. There are no zoom buttons.
- **Pins:** a `halo` ring, an `ink-deep` core, a paper mark. Under the pointer the cursor is `pointer` and the name tag shows. Pressing a pin without dragging opens its photographs: the pin the press landed on, wherever the globe has gone under the pointer by the time it lifts. A finger that has lifted names no place.
- **Name tag:** place name (small, 600) over "Country · N photographs" (micro, `paper-2`), `paper` on `ink`, 1px `halo` outline, on a paper leader with a `halo` underlay; it hangs up-right of its pin and flips near the edges.
- **Keyboard:** the globe is one tab stop (`role="application"`, described by the hint). Arrow keys step through the places in the order they were first photographed, the globe turning to each and a live region saying its name and position ("Tokyo, Japan · 5 photographs. 1 of 121."); Home and End jump to the ends; Enter or Space opens the photographs; plus and minus zoom about the place in hand; each of these takes the globe in hand. 0 or Escape lets go and sets the globe back. The stop's focus ring frames the lower part of the globe's box at rest (under the words) and the whole of the globe's room, from the foot of the header down, once the globe is in hand.

### Sentence (About)
One sentence in the lead style: what he works on. No link, no credit line, no list of sources (the full list of data and type is in the README; the type's licence travels beside the font files, `public/fonts/OFL.txt`).

### Contact rows
- **Row:** a grid of `9.25rem 8.5rem 1.25rem` (name, value, icon), at least 3.5rem tall, the block only as wide as its content. The name in Young Serif 1.75rem, the value in `paper-2`, a 16px icon in `paper-3`.
- **GitHub, LinkedIn:** the whole row is one link; hover turns the value and icon `paper` and moves the arrow 2px up and out.
- **Email:** the name is the mail link (underlined on hover); the rest of the row is a button that copies the address. Its words change from "Copy address" to "Copied" for 2.4s (or "Copy failed"), and a visually hidden status says so. The address is assembled by script and never printed in the markup; without scripts the row is left out.

### Photo viewer
An opaque `ink-deep` plane over everything, a modal dialog. The photograph is contained and centred with no frame; a 2.75rem close button sits top right and takes focus; under the photograph one line, ruled on top in `rule-strong`, at most 60rem wide: previous, the place and country (600), "2 / 5" (`paper-3`, tabular), next. Buttons are `paper-2`, `paper` on `ink-raised` under the pointer, `rule` while pressed. Arrow keys and swipes step; Escape or a press on the ground closes and returns focus to where it was.

### Browser surfaces
- **Focus:** 2px `paper` outline, 2px offset, plus a zero-blur 5px `halo` line outside it. The globe's stop draws its ring inset, across the lower part of the globe's box, clear of the words.
- **Selection:** `sand` ground, `ink` text. Caret `sand`. A drag that starts on the globe's box never selects text.
- **Scrollbars:** 8px, a square `rule-strong` thumb on an `ink` track, `paper-3` on hover.
- **Motion:** `cubic-bezier(0.22, 1, 0.36, 1)` throughout; 120ms for colour and underline changes, 180ms for a row's arrow, 240ms for cross-fades, 420ms for the globe's hand-over and the move between pages, 640ms for Home's globe rising into the page and setting back. `prefers-reduced-motion` collapses every transition and turns the page hand-over off.

## Do's and Don'ts

### Do:
- **Do** keep the globe the only picture, and the same object on every page. When its look changes, remake the still: `~/dev/dw3-lock scripts/terrain/.venv/bin/python scripts/make_horizon.py`.
- **Do** keep words clear of the globe's paint at every window size; let the page grow before the words meet it.
- **Do** set names and titles in Young Serif and everything else in the grotesque.
- **Do** pick the paper step by role: `paper` for names and what is pressed, `paper-2` for what is read, `paper-3` for what is looked up.
- **Do** keep sand for the page in hand.
- **Do** give anything placed over the globe a hard `halo` outline or underlay.
- **Do** draw new icons in the existing hand: 20px box, 1.5px stroke, square caps, mitred joins, no fill.
- **Do** add any new foreground and background pairing to `scripts/check-contrast.mjs`, and any new colour to both `tokens.css` and `tokens.ts`.
- **Do** keep 44px targets on coarse pointers.
- **Do** keep every page whole from its HTML: the still paints first, and the live globe only takes its place.

### Don't:
- **Don't** bring back a Travels page, or a list or table of places. The pins are the way to the photographs.
- **Don't** draw a ring, frame, bar, legend, zoom button or map-mode switch around or over the globe: the wheel, a pinch, a double click and the keyboard zoom it.
- **Don't** use sand for hover, focus, links or decoration, and don't add a second accent.
- **Don't** borrow the globe's red, brass, umber or sea-blue label colours for page UI.
- **Don't** add gradients, alpha tints, glows, blurred shadows, backdrop blur or translucent panels; the sky and the rim of air are the only two.
- **Don't** round corners.
- **Don't** set page text in Castoro or any third face.
- **Don't** uppercase or letter-space labels, and don't put a small label over a title.
- **Don't** put a claim on a page that the owner has not written or the travel data does not show; work is "stablecoins @tempo" and nothing more.
- **Don't** let About or Contact import app code: About has no script, and Contact only its own.
- **Don't** print the email address in any page's markup.
- **Don't** bring a climate dataset back into the bake or a credits list onto a page: the climate zones behind the globe's snow, biomes and seasons are modelled in `scripts/terrain/lib/climate.py` from the bake's own inputs (the owner chose a model over new data on 2026-12-31).
