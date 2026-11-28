/* Basic interior page templates. Richer Tangent Templates are imported as PDF/PNG pages. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const LW = 0.0075;
  const TYPES = [
    {
      id: "blank", label: "Blank", group: "Pages", hasSpacing: false,
      variants: [
        { id: "plain", label: "No page numbers" },
        { id: "num-center", label: "Page number · centre" },
        { id: "num-outer", label: "Page number · outside" }
      ]
    },
    { id: "lined", label: "Lined", group: "Pages", hasSpacing: true, defaultSpacing: 0.35 },
    { id: "dot", label: "Dot grid", group: "Pages", hasSpacing: true, defaultSpacing: 0.25 },
    { id: "graph", label: "Graph", group: "Pages", hasSpacing: true, defaultSpacing: 0.25 }
  ];

  function lines(p, box, spacing, color, startY) {
    const y0 = startY == null ? box.y + spacing : startY;
    for (let y = y0; y <= box.y + box.h + 0.0008; y += spacing) {
      p.line(box.x, y, box.x + box.w, y, color, LW);
    }
  }

  function pageNoStyle(type, opt) {
    if (type === "imported") return "";
    const v = opt.variant || "";
    if (v === "num-center") return "center";
    if (v === "num-outer") return "outer";
    if (v === "plain") return "";
    return (opt.opts && opt.opts.pageNumbers) || "";
  }

  function drawPageNumber(p, opt) {
    const style = pageNoStyle(opt._type || "", opt);
    if (!style || opt.pageIndex == null) return;
    const sheet = opt.sheet, m = opt.margins;
    if (!sheet || !m) return;
    const n = String((opt.pageIndex | 0) + 1);
    const y = sheet.h - m.bottom * 0.45;
    let x = sheet.w / 2, align = "center";
    if (style === "outer") {
      if (m.recto) { x = sheet.w - m.outer * 0.5; align = "right"; }
      else { x = m.outer * 0.5; align = "left"; }
    }
    p.text(n, x, y, { pt: 10, color: "#2C2A7A", align });
  }

  function draw(p, type, box, opt) {
    opt = opt || {};
    opt._type = type;
    const spacing = Math.max(0.12, Number(opt.spacing) || 0.35);
    const color = opt.color || "#8A96B0";
    if (type === "imported" || type === "colouring") {
      const sheet = opt.sheet;
      if (opt.image && sheet) p.imageContain(opt.image, 0, 0, sheet.w, sheet.h);
      else if (opt.image) p.imageContain(opt.image, box.x, box.y, box.w, box.h);
      else {
        p.rect(box.x, box.y, box.w, box.h, color, LW);
        p.text("Imported page", box.x + box.w / 2, box.y + box.h / 2, { pt: 11, color, align: "center" });
      }
      return;
    }
    if (type === "lined" || type === "journal") lines(p, box, spacing, color);
    else if (type === "dot") {
      const r = 0.012;
      for (let y = box.y; y <= box.y + box.h + 0.0008; y += spacing) {
        for (let x = box.x; x <= box.x + box.w + 0.0008; x += spacing) p.dot(x, y, r, color);
      }
    } else if (type === "graph") {
      for (let x = box.x; x <= box.x + box.w + 0.0008; x += spacing) p.line(x, box.y, x, box.y + box.h, color, LW);
      for (let y = box.y; y <= box.y + box.h + 0.0008; y += spacing) p.line(box.x, y, box.x + box.w, y, color, LW);
    }
    drawPageNumber(p, opt);
  }

  function list() { return TYPES; }

  CBB.Templates = { TYPES, draw, list };
  CBB.Generators = { list, draw, TYPES };
})();
