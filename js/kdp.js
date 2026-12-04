/* KDP paperback trim, bleed, margins and spine. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const BLEED = 0.125;
  /* KDP's standard paperback trim sizes (inches). */
  const TRIM_LIST = [
    [5, 8], [5.06, 7.81], [5.25, 8], [5.5, 8.5], [6, 9], [6.14, 9.21], [6.69, 9.61], [7, 10], [7.44, 9.69],
    [7.5, 9.25], [8, 10], [8.25, 6], [8.25, 8.25], [8.25, 11], [8.27, 11.69], [8.5, 8.5], [8.5, 11]
  ];
  const TRIMS = TRIM_LIST.map(([w, h]) => ({
    id: w + "x" + h, w, h,
    label: w + " × " + h + " in" + (w === 8.27 && h === 11.69 ? " (A4)" : w === 6 && h === 9 ? " (most popular)" : w === 8 && h === 10 ? " (default)" : "")
  }));
  const PAPER = {
    white: { id: "white", label: "White", perPage: 0.002252 },
    cream: { id: "cream", label: "Cream", perPage: 0.0025 }
  };

  function trimById(id) { return TRIMS.find(t => t.id === id) || TRIMS.find(t => t.id === "8x10"); }

  function insideMargin(pages) {
    const n = Math.max(1, pages | 0);
    if (n <= 150) return 0.375;
    if (n <= 300) return 0.5;
    if (n <= 500) return 0.625;
    if (n <= 700) return 0.75;
    return 0.875;
  }

  function outsideMargin(bleed) { return bleed ? 0.375 : 0.25; }

  function sheetSize(trim, bleed) {
    return { w: trim.w + (bleed ? BLEED : 0), h: trim.h + (bleed ? BLEED * 2 : 0) };
  }

  /* Odd pages are right-hand (recto): gutter on the left. Even pages: gutter on the right. */
  function pageMargins(pageIndex, pageCount, bleed) {
    const inside = insideMargin(pageCount);
    const outer = outsideMargin(bleed);
    const recto = (pageIndex % 2) === 0;
    return {
      top: outer,
      bottom: outer,
      left: recto ? inside : outer,
      right: recto ? outer : inside,
      inside, outer, recto
    };
  }

  function contentBox(sheet, margins) {
    return {
      x: margins.left,
      y: margins.top,
      w: Math.max(0.1, sheet.w - margins.left - margins.right),
      h: Math.max(0.1, sheet.h - margins.top - margins.bottom)
    };
  }

  function spineWidth(pages, paperId) {
    const paper = PAPER[paperId] || PAPER.white;
    return Math.max(0, pages | 0) * paper.perPage;
  }

  /* Full wrap: 0.125in bleed on every side. */
  function coverSize(trim, pages, paperId) {
    const spine = spineWidth(pages, paperId);
    return {
      w: trim.w * 2 + spine + BLEED * 2,
      h: trim.h + BLEED * 2,
      spine,
      bleed: BLEED,
      trimW: trim.w,
      trimH: trim.h
    };
  }

  function inches(n) { return (Math.round(n * 10000) / 10000).toFixed(n >= 1 ? 3 : 4).replace(/0+$/, "0").replace(/\.$/, ""); }
  function px(inches, dpi) { return Math.max(1, Math.round(inches * dpi)); }

  CBB.KDP = {
    BLEED, TRIMS, PAPER, MIN_PAGES: 24, MAX_PAGES: 828, COVER_DPI: 300,
    trimById, insideMargin, outsideMargin, sheetSize, pageMargins, contentBox,
    spineWidth, coverSize, inches, px
  };
})();
