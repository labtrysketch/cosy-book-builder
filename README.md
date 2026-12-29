# Cosy Book Builder

**Live:** [https://cosy-book-builder.vercel.app](https://cosy-book-builder.vercel.app)

A Book Bolt-style studio for Lisa’s KDP low-content books. Everything runs in the browser. Nothing is uploaded.

Richer interiors (comic, recipe, Cornell, sheet music, handwriting, and the rest) already live in **Tangent Templates**. This app keeps built-in pages simple, and you can import those templates as PDF or PNG pages into a book.

## What’s in this foundation

- The **Book Wizard** is the landing view and the first sidebar item. It walks through type → keywords → size → interior → cover → listing → finish, and saves your place in the project.
- A left sidebar (Start, Research, Create, Puzzles, Listing). Create includes **Interior** and **Cover template**. Other features plug in through the contract in [MODULES.md](MODULES.md).
- **Project files:** autosave in this browser (IndexedDB, with a localStorage fallback) plus Save JSON / Open JSON. The menu bar’s **File** menu adds New Document, Open, Open Recent, Save, Save As, Import, and Choose working folder. Recent remembers book codes so the same code rebuilds the same puzzles.
- **Menu bar:** File, Edit, View, Puzzles, Cover, Help. See [MENU-BAR.md](MENU-BAR.md) to reuse the bar in another app.
- **KDP geometry:** trim sizes 5×8, 5.5×8.5, 6×9, 7×10, 8×10, 8.5×8.5, 8.5×11; optional 0.125 in bleed; inside margins that grow with page count per KDP’s rules.
- **Page builder:** add N pages of a basic template (blank with page numbers, lined, dot grid, graph), **Import PDF or PNG pages** (for Tangent Templates), reorder or delete sections, preview facing-page gutters, and export a print-ready interior PDF at true size.
- **Review marks** (under Listing): open an interior or cover PDF and stamp checks, Xs with comments, or numbered notes. Marks sit on a separate overlay — the original PDF is never changed. Export a fix list or a marked-up copy.
- **Planner Maker** (under Create): a dated 2027 Day Planner (Daily 590 pages or Weekly 172 pages, 8.5 × 11) with swappable theme packs (Cosy Kawaii, Christmas stub), monthly colouring-page drop-ins, interior and wrap-cover PDFs. See [modules/planner/README.md](modules/planner/README.md).
- **Cover template:** full wrap size including spine (white paper 0.002252 in/page, cream 0.0025 in/page) and a 300 dpi PNG with bleed, trim, spine and barcode guides.

Sister apps (sidebar): [Tile maker](https://smile-tile.vercel.app), [Sketchpad](https://cosy-vector-sketchpad.vercel.app), [Pattern checker](https://cosy-pattern-checker.vercel.app).

## Quick try

1. Open the app — it lands on the **Book Wizard**. Name a lined/journal notebook, go Next through Niche and Size (8 × 10 in is the default; switch it any time).
2. On Interior, **Open page builder**, add 24 lined pages, then come back and press **Done, next**. Finish the cover and listing steps, or skip ahead to Finish.
3. On Finish, download the interior PDF and use **Publish on KDP** (it only opens kdp.amazon.com — nothing is uploaded for you).
