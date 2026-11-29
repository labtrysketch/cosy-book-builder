/* Planner Maker: tiny SVG path parser (M L H V C S Q T Z, absolute + relative). Output: absolute cubic ops. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});
  const cache = new Map();

  function parse(d) {
    if (cache.has(d)) return cache.get(d);
    const toks = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
    const ops = [];
    let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0, lqx = 0, lqy = 0, prev = "";
    const num = () => parseFloat(toks[i++]);
    while (i < toks.length) {
      if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
      const rel = cmd === cmd.toLowerCase() && cmd !== "z" ? true : false;
      const c = cmd.toUpperCase();
      const ox = rel ? x : 0, oy = rel ? y : 0;
      if (c === "Z") { ops.push(["Z"]); x = sx; y = sy; prev = "Z"; continue; }
      if (c === "M") { x = ox + num(); y = oy + num(); sx = x; sy = y; ops.push(["M", x, y]); cmd = rel ? "l" : "L"; prev = "M"; continue; }
      if (c === "L") { x = ox + num(); y = oy + num(); ops.push(["L", x, y]); }
      else if (c === "H") { x = ox + num(); ops.push(["L", x, y]); }
      else if (c === "V") { y = oy + num(); ops.push(["L", x, y]); }
      else if (c === "C" || c === "S") {
        let x1, y1;
        if (c === "C") { x1 = ox + num(); y1 = oy + num(); }
        else if (prev === "C" || prev === "S") { x1 = 2 * x - lcx; y1 = 2 * y - lcy; } else { x1 = x; y1 = y; }
        const x2 = ox + num(), y2 = oy + num(), ex = ox + num(), ey = oy + num();
        ops.push(["C", x1, y1, x2, y2, ex, ey]); lcx = x2; lcy = y2; x = ex; y = ey;
      } else if (c === "Q" || c === "T") {
        let qx, qy;
        if (c === "Q") { qx = ox + num(); qy = oy + num(); }
        else if (prev === "Q" || prev === "T") { qx = 2 * x - lqx; qy = 2 * y - lqy; } else { qx = x; qy = y; }
        const ex = ox + num(), ey = oy + num();
        ops.push(["C", x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), ex + 2 / 3 * (qx - ex), ey + 2 / 3 * (qy - ey), ex, ey]);
        lqx = qx; lqy = qy; x = ex; y = ey;
      } else { i++; continue; }
      prev = c;
    }
    cache.set(d, ops);
    return ops;
  }
  P.Path = { parse };
})();
