/* Page sections: add, reorder, delete, flatten to pages. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  let seq = 1;

  function newSection(type, count, opt) {
    return {
      id: "s" + (seq++),
      type: type || "lined",
      count: Math.max(1, Math.min(828, count | 0 || 1)),
      variant: (opt && opt.variant) || "",
      spacing: opt && opt.spacing != null ? Number(opt.spacing) : 0.35,
      color: (opt && opt.color) || "#8A96B0",
      image: (opt && opt.image) || null,
      imageName: (opt && opt.imageName) || "",
      opts: (opt && opt.opts) || {}
    };
  }

  function pageCount(sections) {
    return (sections || []).reduce((n, s) => n + (s.count | 0), 0);
  }

  function pageAt(sections, index) {
    let i = index;
    for (const s of sections) {
      if (i < s.count) return { section: s, offset: i, index };
      i -= s.count;
    }
    return null;
  }

  function move(sections, id, dir) {
    const i = sections.findIndex(s => s.id === id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= sections.length) return;
    const t = sections[i];
    sections[i] = sections[j];
    sections[j] = t;
  }

  function remove(sections, id) {
    const i = sections.findIndex(s => s.id === id);
    if (i >= 0) sections.splice(i, 1);
  }

  CBB.Builder = { newSection, pageCount, pageAt, move, remove };
})();
