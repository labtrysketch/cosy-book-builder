/* Draw a page template onto a painter (inches). */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const TYPES = [
    { id: "blank",     label: "Blank" },
    { id: "lined",     label: "Lined" },
    { id: "dot",       label: "Dot grid" },
    { id: "graph",     label: "Graph" },
    { id: "journal",   label: "Journal" },
    { id: "colouring", label: "Colouring" }
  ];
  const LW = 0.0075; /* ~0.54 pt */

  function lines(p, box, spacing, color, startY) {
    const y0 = startY == null ? box.y + spacing : startY;
    for (let y = y0; y <= box.y + box.h + 0.0008; y += spacing) {
      p.line(box.x, y, box.x + box.w, y, color, LW);
    }
  }

  function draw(p, type, box, opt) {
    const spacing = Math.max(0.12, Number(opt.spacing) || 0.35);
    const color = opt.color || "#8A96B0";
    if (type === "blank") return;
    if (type === "lined") { lines(p, box, spacing, color); return; }
    if (type === "journal") {
      const labelY = box.y + 0.22;
      p.text("Date", box.x, labelY, { pt: 11, color: "#2C2A7A" });
      p.line(box.x + 0.48, labelY + 0.02, box.x + box.w, labelY + 0.02, color, LW);
      lines(p, box, spacing, color, box.y + 0.5 + spacing * 0.2);
      return;
    }
    if (type === "dot") {
      const r = 0.012;
      for (let y = box.y; y <= box.y + box.h + 0.0008; y += spacing) {
        for (let x = box.x; x <= box.x + box.w + 0.0008; x += spacing) p.dot(x, y, r, color);
      }
      return;
    }
    if (type === "graph") {
      for (let x = box.x; x <= box.x + box.w + 0.0008; x += spacing) p.line(x, box.y, x, box.y + box.h, color, LW);
      for (let y = box.y; y <= box.y + box.h + 0.0008; y += spacing) p.line(box.x, y, box.x + box.w, y, color, LW);
      return;
    }
    if (type === "colouring") {
      if (opt.image) {
        p.imageContain(opt.image, box.x, box.y, box.w, box.h);
      } else {
        p.rect(box.x, box.y, box.w, box.h, color, LW);
        p.text("Upload an image to fill this page", box.x + box.w / 2, box.y + box.h / 2, {
          pt: 11, color, align: "center"
        });
      }
    }
  }

  CBB.Templates = { TYPES, draw };
})();
