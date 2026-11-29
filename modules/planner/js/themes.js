/* Planner Maker theme packs. A pack only fills named slots; the base layout decides where every slot sits,
   so swapping packs never moves a date, line or box. See modules/planner/README.md. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});
  const packs = new Map();
  const here = (typeof document !== "undefined" && document.currentScript && document.currentScript.src) || "";

  function register(pack) {
    const src = (typeof document !== "undefined" && document.currentScript && document.currentScript.src) || "";
    pack.baseUrl = pack.baseUrl || src.replace(/pack\.js(\?.*)?$/, "");
    pack.slots = pack.slots || {}; pack.icons = pack.icons || {}; pack.palette = pack.palette || {};
    packs.set(pack.id, pack);
    if (P.Themes.onRegister) P.Themes.onRegister(pack);
  }
  const list = () => Array.from(packs.values());
  const get = id => packs.get(id) || list()[0];

  /* Icon: array of parts in a 0–100 box. "d" string = stroked path; {d, fill:true}; {c:[cx,cy,r], fill?}. */
  function drawIcon(p, icon, box, o = {}) {
    if (!icon || !box) return;
    const s = Math.min(box.w, box.h) / 100;
    const ox = box.x + (box.w - 100 * s) / 2, oy = box.y + (box.h - 100 * s) / 2;
    const tx = v => ox + (o.flipX ? 100 - v : v) * s, ty = v => oy + (o.flipY ? 100 - v : v) * s;
    const ink = o.color || "#000", w = o.w || 1;
    for (const part of icon) {
      const d = typeof part === "string" ? { d: part } : part;
      const solid = d.fill ? { fill: ink, noStroke: !!d.noStroke } : o.fillColor ? { fill: o.fillColor } : {};
      if (d.c) { p.circle(tx(d.c[0]), ty(d.c[1]), d.c[2] * s, Object.assign({ color: ink, w }, solid)); continue; }
      const ops = P.Path.parse(d.d).map(op => op[0] === "Z" ? op : [op[0]].concat(op.slice(1).map((v, k) => k % 2 ? ty(v) : tx(v))));
      const closed = ops.some(op => op[0] === "Z");
      p.path(ops, Object.assign({ color: ink, w }, closed ? solid : (d.fill ? solid : {})));
    }
  }

  /* Resolve a slot value: a name, or an array picked by index. */
  function slotIcon(theme, slot, index = 0) {
    let v = theme.slots[slot];
    if (Array.isArray(v)) v = v.length ? v[index % v.length] : null;
    return v ? theme.icons[v] || null : null;
  }
  function drawSlot(p, theme, slot, box, o = {}) {
    const icon = slotIcon(theme, slot, o.index || 0);
    if (icon) drawIcon(p, icon, box, Object.assign({ w: (theme.lineWeight || 1) * (o.weight || 1) }, o));
  }

  /* Page frame slot: the pack picks a style; the base gives the box. */
  function drawFrame(p, theme, box) {
    const f = theme.frame || { style: "rounded" };
    const w = f.width || 1.2, r = f.radius == null ? 0.2 : f.radius;
    if (f.style === "none") return;
    if (f.style === "double") { p.rect(box.x, box.y, box.w, box.h, { r, w }); p.rect(box.x + 0.06, box.y + 0.06, box.w - 0.12, box.h - 0.12, { r: Math.max(0, r - 0.06), w: w * 0.5 }); }
    else if (f.style === "dashed") p.rect(box.x, box.y, box.w, box.h, { r, w, dash: [4, 3] });
    else p.rect(box.x, box.y, box.w, box.h, { r, w });
    if (f.dots) {
      const step = f.dots === true ? 0.5 : f.dots, inset = 0.09;
      for (let x = box.x + 0.8; x < box.x + box.w - 0.8; x += step) { p.circle(x, box.y + inset, 0.012, { fill: "#000", noStroke: true }); p.circle(x, box.y + box.h - inset, 0.012, { fill: "#000", noStroke: true }); }
    }
  }

  P.Themes = { register, list, get, drawIcon, drawSlot, slotIcon, drawFrame, packs, moduleDir: here.replace(/js\/themes\.js(\?.*)?$/, "") };
})();
