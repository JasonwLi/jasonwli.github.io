# PRODUCT.md — jasonli.world

## What this is

Jason Li's personal website, in three pages: **Home**, **About**, **Contact**. Work is stated in one line (**stablecoins @tempo**; no work history, no résumé). The one other subject is **travel**: the globe on Home, which a visitor can turn, carries a pin at every place he has photographed in person (121 places across 42 countries at the time of writing, regenerated from his own iPhone library; no photos that are clearly of a person; exact counts live in `public/travel-data.json`).

## Audience

Collaborators, internet friends, the curious. They should leave knowing what he works on in three words and that he has genuinely seen the world.

## Register

`brand` — a personal site. Design IS the product.

## Platform

`web` — Vite + React + TypeScript, react-three-fiber for the 3D globe, motion for the one UI transition. Static build, no backend.

## Voice

Plain, exact, quietly confident: figures and place names do the talking.

## Structure

Three pages under one sky: a night-blue ground that deepens toward the foot, paper-white words, and the site's own painted globe as the only picture. Sand marks the page in hand. The same small header on all three: the name at the left (on Home the name is the page's title instead, and steps into that place when the globe is taken in hand), the three page links (Home, About, Contact) at the right.

The globe rises from the foot of every page. On About and Contact it is a still (a real render of the globe, cut out of its ground; `scripts/make_horizon.py` remakes it). On Home the same view is live.

### Home (`/`)

The name and **stablecoins @tempo**, in the sky over the globe's curve, and nothing else written (the owner cut the count of places and the pointer hint on 2026-12-31); and the globe itself: an EU4-painterly terrain globe with lettered region and sea names, 3D monuments, towns and ships painted with the ground's own brush, a thin rim of blue air where it meets the sky, and a pin at every place photographed.

- **Taking it in hand.** At rest the globe is the horizon at the foot of the page. A press on it, a turn, a zoom or a key on its keyboard stop brings it up (the owner asked for this on 2027-01-01): in about two thirds of a second the globe rises until its crest stands just under the header and comes most of the way to the middle of the page, the name steps up into the header, where it stands on the other two pages, and the line of work leaves. Escape, a press on the name, or a press on the sky sets it all back by the same move, and the view returns to the resting horizon, turned as it was left. With reduced motion both changes are immediate.
- **Turning it.** Drag the globe and it turns, the point taken hold of staying under the pointer (while the globe is rising it keeps the way it is turned; only the pointer's own movement turns it). No controls sit around it. A drag that begins on the bare sky turns nothing and selects none of the page's words on its way (the words stay selectable from a press on them).
- **Zooming it.** The wheel or a two-finger scroll over the globe, a pinch and a double click zoom about the point under the pointer: out to the whole globe as a dome, in to the close map. A double click on the sky returns to the resting horizon.
- **Pins.** Pointing at a pin names its place (name, country, number of photographs); pressing it opens the place's photographs in a full-screen viewer (arrows or a swipe step through them).
- **Keyboard.** The globe is one tab stop: the arrow keys step through the places in the order they were first photographed, the globe turning to each; Enter opens the photographs; plus and minus zoom, 0 or Escape returns to the resting view. One line saying so shows while the globe's stop has keyboard focus, and follows the name up when the globe is in hand.
- **First paint.** The page is whole from its HTML: the words and a still of the globe. The live globe mounts over the still in exactly the still's view and shows only once it is painted and its monuments, towns and ships are up, so the picture becomes the globe without anything moving or blinking. The 3D monuments, towns, ships and small life are the site's own models, built in code, and are drawn on every device the globe runs on (the owner asked for them back on 2027-01-01: the lightest graphics level used to leave them out); that level only paints the ground more simply. Without WebGL2, or for a visitor saving data, the still stays.

### About (`/about/`)

One sentence: what he works on. No work history, no bio beyond what the owner has written, no travel copy and no pointer to Contact (the owner cut them on 2026-12-31). No credit line: the globe's climate zones are the site's own model (`scripts/terrain/lib/climate.py`), so nothing on it asks for one; the full list of data and type is in the README (`src/data/credits.ts`). One static document; no script.

### Contact (`/contact/`)

GitHub, LinkedIn and Email as three rows under the page's title. The Email row opens a mail draft or copies the address; the address is never printed in the page's markup. One static document with one small script.

## Data

- `public/travel-data.json` — generated from Photos library export, fetched at runtime (do not hand-edit).
- `public/photos/<slug>/…` — web-optimized (1600px JPEG, EXIF-stripped) scenery photos, ≤5 per location.

## Hard constraints

- No work history on the site: the only statement about work is "stablecoins @tempo".
- Three pages: Home (with the globe a visitor can turn), About and Contact, with the socials on Contact. There is no Travels page and no list or table of places: the globe's pins are the way to the photographs. The structure follows other people's plain personal sites; the look is the site's own and must not copy any of them.
- Dark ground.
- No photos that are clearly *of* a person — big faces, posed groups, subject-sized figures (enforced by Vision face sizes + YOLO person-box sizes during export). Incidental distant people in scenery are allowed.
- Photos are EXIF-stripped before publishing (no GPS leakage beyond the deliberate city-level pings).
