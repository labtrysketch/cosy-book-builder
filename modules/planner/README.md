# Planner Maker

Create → Planner Maker. A dated Day Planner (default 2027, 8.5 × 11 in, black & white, no bleed) with swappable theme packs.

## Base layer (fixed)
`js/layout.js` plans and paints every page. Order: title · year at a glance (spread) · next-year preview · goals · birthdays & holidays (spread) ·
then for each month: "Hello month" intentions (left) + colouring page (right) · month-at-a-glance grid (left) + notes/focus/habit tracker (right) ·
week-at-a-glance spreads (Mon–Thu left; Fri–Sun, priorities, to-do and habits right) · **Daily edition only:** one page per day (hourly schedule 6 AM–9 PM,
top 3, to-do, notes, mood, water) plus a "week in review" page so every week spread still opens on a left page · back: Year in Pixels, year in review, contacts, notes.

- Weekly edition 2027: 172 pages. Daily edition 2027: 590 pages (KDP 8.5 × 11 B&W max is 828). Page counts are always even.
- Margins: 0.5 in top/bottom/outside; inside = KDP minimum for the page count (`CBB.KDP.insideMargin`) + 0.125 in.
- Weeks start Monday (Sunday optional). The opening week (Dec 28 2026 – Jan 3 2027) belongs to January.
- Cover: `P.Build.cover()` makes the full-wrap PDF with `CBB.KDP.coverSize` (white paper 0.002252 in/page, 0.125 in bleed). Spine text only at 79+ pages. The KDP barcode corner on the back is left clear.

## Theme packs (accent layer)
Each pack is its own folder under `themes/` with a `pack.js` that calls `CBB.Planner.Themes.register({...})` (a JS file rather than JSON so the app still opens from `file://`).
List the folder in `themes/index.js`. A pack fills named slots only — it never sets positions:

| Slot | Where the base puts it |
|---|---|
| `frame` (style object) | page border on the safe box |
| `corner` | four corners (drawn for top-left, mirrored) |
| `header.left` / `header.right` | either side of every page title (arrays rotate by page) |
| `footer` | either side of the page number |
| `box.icon` | top-right of every titled box |
| `weekday` | 7 icons, Sunday first, on day boxes and daily pages |
| `mood` (5), `water`, `habit` | daily trackers, Year in Pixels legend, habit boxes |
| `hero` | title page, placeholder colouring, cover |
| `colouring.motif` (12), `colouring.scatter` | placeholder colouring art + month headers |
| `palette`, `cover*` | cover colours and words (interior stays B&W) |

Icons are stroke-only line art in a 0–100 box: `"M… Z"` path strings, `{d, fill:true}` for solid dots, `{c:[cx,cy,r]}` circles.
**New version = copy a pack folder, change `id`/`name`/`version`, swap icons or slot picks, add it to `themes/index.js`.**

## Monthly colouring pictures
Upload a PNG per month in the Planner Maker screen (stored in IndexedDB `cbb-planner`, per theme pack, flattened to white, ≤ 2400 px), or ship files
in a pack's `colouring/` folder and list them as `colouring: { "1": "colouring/01.png", … }`. Uploads win over pack files; with neither, the placeholder art is used.

## Tests
`node modules/planner/tests/generate.mjs [outDir]` builds both editions + covers in Node and checks even page counts, 365 daily pages, Jan 1 2027 = Friday,
spread parity and that nothing is drawn outside the margins. `THEME=christmas` runs it with the stub pack.
