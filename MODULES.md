# Cosy Book Builder — module contract

The shell owns the chrome, the project file, KDP page geometry, the interior page builder, and PDF export. Feature teams plug in at `modules/`.

Please keep your work in your folder so we can push without stepping on each other:

- `modules/research/` — research and listing helpers (keywords, niches, listing copy; listing sidebar items may also live here or in a `modules/listing/` file you add)
- `modules/cover/` — cover designer
- `modules/puzzles/` — puzzle creator

## 1. Add your script to the manifest

Edit `modules/manifest.js` and append one path:

```js
window.CBB_MODULE_SCRIPTS = [
  "modules/research/research.js"
];
```

Classic scripts only (no bundler, no npm). The app must still open from `file://`. List more files if you need them, in order.

## 2. Register a sidebar item

```js
CBB.registerModule({
  id: "keyword-research",          // unique, stable
  section: "research",             // "research" | "create" | "puzzles" | "listing"
  label: "Keywords",
  icon: "🔍",                      // optional, short
  order: 10,                       // lower comes first within the section
  render(container, project, api) {
    container.innerHTML = "";
    // build your UI into `container`
  },
  destroy() {                      // optional, called when the user leaves this view
  }
});
```

You may call `registerModule` more than once (one sidebar entry per view). If `id` is reused, the later call replaces the earlier one.

## 3. The `project` object (shared, mutable)

```js
{
  version: 1,
  name: "Untitled book",
  trimId: "8x10",         // default; see CBB.KDP.TRIMS
  bleed: false,
  paper: "white",         // "white" | "cream"
  sections: [],           // interior page sections (owned by the Interior view)
  preview: 0,
  guides: true,
  data: {                 // yours — keep state under data[yourModuleId]
    "keyword-research": { /* your JSON-serialisable state */ }
  },
  updatedAt: 0
}
```

Do not replace the project object; mutate it in place. Put module-specific state in `project.data[id]`, not on the root, so JSON save/load and autosave keep it.

```js
const mine = api.moduleData();          // project.data[your id], created if missing
mine.query = "kawaii journals";
api.changed();                          // autosave + refresh page-count chrome
```

Images should be data URLs or similarly serialisable. Keep files modest; the whole project is stored in localStorage and in the exported JSON.

## 4. The `api` object

- `api.project` — same as the `project` argument
- `api.moduleData(id?)` — get (and create) `project.data[id]`; defaults to this module’s id
- `api.changed()` — call after you edit the project (autosaves, updates the header)
- `api.navigate(moduleId)` — switch the main view
- `api.toast(message)` — short status bubble
- `api.download(blob, filename)` — trigger a file download
- `api.KDP` — trim sizes, bleed, margins, spine, cover size (`CBB.KDP`)
- `api.Builder` — interior sections (`pageCount`, `pageAt`, `newSection`, …)
- `api.Export` — `exportPdf(project)` and painters
- `api.Cover` — cover-template PNG helpers
- `api.Generators` — interior template catalog

KDP helpers you may need:

- `CBB.KDP.trimById(id)` → `{ id, w, h, label }` in inches
- `CBB.KDP.sheetSize(trim, bleed)` — interior PDF page size
- `CBB.KDP.pageMargins(pageIndex, pageCount, bleed)` — inside gutter grows with page count
- `CBB.KDP.coverSize(trim, pages, paper)` — full wrap including 0.125 in bleed and spine (white 0.002252 in/page, cream 0.0025 in/page)

## 5. Styling

The shell uses Lisa’s cosy blues (robin’s egg, cobalt, indigo) and these CSS hooks, which you can reuse:

- `.panel`, `.card`, `.row`, `.hint`, `.btn`, `.primary`, `.ghost`, `.danger`
- `.field` (label + input), `.btn-row`, `.mute`

Wrap your root in `<div class="view">` so padding matches. Do not restyle `body`, `#sidebar`, or `#workspace`.

## 6. Etiquette

- Pull or rebase onto `main` before every push.
- Do not rewrite `index.html`, `js/app.js`, `js/registry.js`, `js/project.js`, or other teams’ folders.
- Adding a new script tag is not required if the path is in `modules/manifest.js`.

## Puzzle Creator hooks (added Dec 2026)

Puzzle Creator (`modules/puzzles/js/book.js`) exposes `CBBP.bookHooks` so add-ons plug in without editing it:

| hook | signature | used by |
|---|---|---|
| `planDiff` | `(set, i, cfg) => "easy"…or null` | graded Sudoku exact counts |
| `beforeBuild` | `async (cfg, onProgress, cancel)` | graded Sudoku (Web Worker), flip-book frame prep |
| `prePuzzle` | `(cfg, spec, set) => puzzle or null` | graded Sudoku (saved puzzles) |
| `geom` | `(cfg, g, page, pages)` (may shrink `g.content`) | flip-book keeps puzzles clear of the corner |
| `afterPage` | `(P, cfg, pages, index, g)` (`P.doc` = jsPDF, `P.ctx` = canvas) | flip-book draws its frame |
| `pdfDoc` | `(doc, cfg, book)` | pdf-stamp (repeatable PDFs) |

Add-on files: `modules/puzzles/js/graded-core.js` + `graded.js` (technique-graded Sudoku with exact Easy/Medium/Hard counts,
uniqueness check, rotation/mirror-proof duplicate check, Web Worker), `modules/puzzles/js/pdf-stamp.js`,
`modules/flipbook/` (Flip-book corner panel: MP4/MOV/GIF/ZIP/PNG or Page corners frames → black & white, player, how-to),
`modules/progress/progress.js` (Book progress % meter + "Continue where you left off?").
Book progress: any module can call `CBB.Progress.register({ id, label, weight, done(project) })`.
Everything is stored in the project (`data.puzzles.graded`, `data.flipbook`), so Save JSON → Open → Make PDF gives the same file.
Browser test: `/workspace/products/cbb-merge/tests/merge-test.js` (outside the repo).
