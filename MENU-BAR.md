# Cosy menu bar

A small, self-contained menu bar for Lisa’s apps. One JS file, one CSS file, no dependencies, no build step.

Files in this repo:

- `modules/menubar/menubar.js`
- `modules/menubar/menubar.css`

This pull request adds the bar to **Cosy Book Builder only**. The other apps can copy the same two files later.

## Drop it into an app

1. Copy `menubar.js` and `menubar.css` into the app (any folder is fine).
2. Load the CSS, then the JS:

```html
<link rel="stylesheet" href="menubar.css">
<script src="menubar.js"></script>
```

3. Mount it with that app’s own menus:

```js
CosyMenuBar.mount({
  target: document.querySelector(".appbar") || document.body,
  prepend: true,
  phoneLabel: "Menu ▾",
  menus: [
    {
      id: "file",
      label: "File",
      items: [
        { id: "new", label: "New Document", shortcut: "Mod+Alt+N", run: () => newDocument() },
        { id: "open", label: "Open…", shortcut: "Mod+O", run: () => openProject() },
        { sep: true },
        { id: "save", label: "Save", shortcut: "Mod+S", run: () => saveProject(false) },
        { id: "saveas", label: "Save As…", shortcut: "Mod+Shift+S", run: () => saveProject(true) }
      ]
    },
    {
      id: "edit",
      label: "Edit",
      items: [
        { id: "undo", label: "Undo", shortcut: "Mod+Z", run: () => undo() },
        { id: "redo", label: "Redo", shortcut: "Mod+Shift+Z", run: () => redo() }
      ]
    },
    { id: "view", label: "View", items: [ /* zoom, panels, rulers */ ] },
    { id: "help", label: "Help", items: [ { id: "about", label: "About", run: () => alert("…") } ] }
  ]
});
```

`Mod` means Ctrl on Windows and Cmd on a Mac. Shortcuts still fire while a field is focused, the same way desktop apps do.

Each item may also set `enabled`, `checked`, `note`, or `sep: true`. `label`, `enabled`, `checked` and `note` can be functions so the menu stays current.

On a phone the bar collapses to **Menu ▾**. Arrow keys move through an open menu; Escape closes it.

The look uses the Book Builder blues. Override `--cmb-*` variables on `.cmb` if another app wants its own colours.

## Suggested menus for a later rollout

These are suggestions only. Do not change the other repos in this PR.

### Cosy Vector Sketchpad
Repo: [labtrysketch/cosy-vector-sketchpad](https://github.com/labtrysketch/cosy-vector-sketchpad)

The Sketchpad already has a File ▾ button. A later rollout can swap that for this bar and keep the same actions.

- **File:** New Document, Open…, Save, Save As…, Import SVG…, Export SVG, Export PNG…, Export selection…, Export each object…, Export each layer…, Batch export PNGs…, Send back to Book Builder
- **Edit:** Undo, Redo, Cut, Copy, Paste, Paste in place, Duplicate, Delete, Select all, Group, Ungroup
- **View:** Zoom in, Zoom out, Fit artboard, 100%, Show rulers, Show grid/guides, Pathfinder panel, Duplicate preview
- **Object:** Sticker outline…, Pathfinder, Type on a path, Create outlines, Simplify path…, Flip horizontal, Flip vertical
- **Help:** Shortcut list

### Cosy Pattern Checker
Repo: [labtrysketch/cosy-pattern-checker](https://github.com/labtrysketch/cosy-pattern-checker)

- **File:** Open tiles…, Open folder…, Export PNG, Export zip, Split into pieces, Export selected pieces
- **Edit:** Clear tiles, Select all pieces, Skip selected
- **View:** 3×3 repeat, Zoom, Seam inspect, Split tab
- **Help:** Square / 2000×2000 rules

### Cosy Tile Pattern Maker (Smile Tile)
Repo: [labtrysketch/smile-tile](https://github.com/labtrysketch/smile-tile)

- **File:** New project, Open JSON…, Save JSON, Import SVG/PNG motif…, Export tile PNG, Export PDF
- **Edit:** Undo, Redo, Delete motif, Duplicate motif
- **View:** Show grid, Snap to grid, Ghosted neighbours, Preview zoom, 3×3 repeat
- **Tile:** Square repeat, Half-brick, Half-drop
- **Help:** How wrapping works

### Cozy Tiles
Repo: [labtrysketch/cozy-tiles](https://github.com/labtrysketch/cozy-tiles)

The repo is still a stub (sliding-tile puzzle). Suggested starter menus:

- **File:** New game, Restart
- **Edit:** Undo move
- **View:** Picture hint, Move counter
- **Help:** How to play

### YouTube transcript tool
Repo: [labtrysketch/youtube-transcript-tool](https://github.com/labtrysketch/youtube-transcript-tool)

- **File:** New transcript (clear), Download .txt, Download .srt, Download .vtt, Download .json
- **Edit:** Copy transcript, Copy with timestamps
- **View:** Timestamps on/off, Language, Play video
- **Help:** Supported YouTube links
