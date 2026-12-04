# Page corners

Create → **Page corners**. Batch tick boxes that add to every page of an **Artboards (SVG book)** at once, inside the KDP margins. They show in the Artboards preview and print in the exported PDF.

- **Page numbers:** every other page (artwork pages only, blank backs skipped) or every page; bottom centre or top outer corner; book page numbers (3, 5, 7…) or an artwork count (1, 2, 3…). Numbers sit between the safe area and KDP's 0.25 in minimum margin, in embedded Nunito.
- **Flip-book corner:** upload about 25 SVG frames (files, folder or drop; ordered by filename) or use the built-in bouncing heart. Frame 1 goes on the first page, frame 2 on the next, and so on. Choose artwork pages only or every page, what happens when frames run out (loop, ping-pong, hold the last frame, stop), the start frame, frame size and distance from the outer bottom edge (never closer than 0.25 in). Frames stay vector in the PDF. A preview plays the animation on a mock page.
- **Reuse:** *Save this set…* keeps the frames in this browser (IndexedDB) for every book; *Download set file* / *Open set file* backs them up as JSON. The frames are also saved inside each book's project file.

How it plugs in: `CBB.SvgPagesOverlays.push((L, i) => items)` (see `modules/svgpages/js/export.js`). `js/logic.js` is pure and tested (`tests/test-logic.mjs`).
