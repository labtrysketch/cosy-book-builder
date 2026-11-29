/* Planner Maker painters. One drawing API (inches, points for line widths and fonts) for jsPDF and canvas,
   plus a recorder that flags anything drawn outside the page's safe box. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});
  const PT = 1 / 72;
  function rgb(hex) {
    const h = (hex || "#000").replace("#", ""); const n = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
    return [parseInt(n.slice(0, 2), 16) || 0, parseInt(n.slice(2, 4), 16) || 0, parseInt(n.slice(4, 6), 16) || 0];
  }
  /* Rough Helvetica width (used by canvas + recorder when no PDF metrics are available). */
  function approxWidth(str, pt, bold) { return String(str).length * pt * PT * (bold ? 0.58 : 0.52); }

  function pdf(doc) {
    const stroke = o => { const c = rgb(o.color || "#000"); doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth((o.w || 0.75) * PT); doc.setLineDashPattern(o.dash ? o.dash.map(v => v * PT) : [], 0); };
    const fill = o => { const c = rgb(o.fill); doc.setFillColor(c[0], c[1], c[2]); };
    const style = o => o.fill && o.noStroke ? "F" : o.fill ? "FD" : "S";
    const font = (pt, bold) => { doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(pt); };
    return {
      kind: "pdf", doc,
      textWidth(str, pt, bold) { font(pt, bold); return doc.getTextWidth(String(str)); },
      line(x1, y1, x2, y2, o = {}) { stroke(o); doc.line(x1, y1, x2, y2); },
      rect(x, y, w, h, o = {}) { stroke(o); if (o.fill) fill(o); if (o.r) doc.roundedRect(x, y, w, h, o.r, o.r, style(o)); else doc.rect(x, y, w, h, style(o)); },
      circle(x, y, r, o = {}) { stroke(o); if (o.fill) fill(o); doc.circle(x, y, r, style(o)); },
      text(str, x, y, o = {}) {
        font(o.pt || 11, o.bold); const c = rgb(o.color || "#000"); doc.setTextColor(c[0], c[1], c[2]);
        doc.text(String(str), x, y, { align: o.align || "left", baseline: "alphabetic", angle: o.angle || 0 });
      },
      path(ops, o = {}) {
        stroke(o); if (o.fill) fill(o);
        let open = false;
        for (const op of ops) {
          if (op[0] === "M") { doc.moveTo(op[1], op[2]); open = true; }
          else if (op[0] === "L") doc.lineTo(op[1], op[2]);
          else if (op[0] === "C") doc.curveTo(op[1], op[2], op[3], op[4], op[5], op[6]);
          else if (op[0] === "Z") doc.close();
        }
        if (!open) return;
        if (o.fill && o.noStroke) doc.fill(); else if (o.fill) doc.fillStroke(); else doc.stroke();
      },
      image(img, x, y, w, h) {
        try { doc.addImage(img.data, img.fmt || "PNG", x, y, w, h, img.alias, "FAST"); } catch (e) { /* skip a bad image */ }
      }
    };
  }

  function canvas(ctx, s) {
    const set = o => { ctx.strokeStyle = o.color || "#000"; ctx.lineWidth = Math.max(0.5, (o.w || 0.75) * PT * s); ctx.setLineDash(o.dash ? o.dash.map(v => v * PT * s) : []); };
    const finish = o => { if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); } if (!(o.fill && o.noStroke)) ctx.stroke(); };
    const fontStr = (pt, bold) => `${bold ? "bold " : ""}${pt * PT * s}px Helvetica, Arial, sans-serif`;
    return {
      kind: "canvas",
      textWidth(str, pt, bold) { ctx.font = fontStr(pt, bold); return ctx.measureText(String(str)).width / s; },
      line(x1, y1, x2, y2, o = {}) { set(o); ctx.beginPath(); ctx.moveTo(x1 * s, y1 * s); ctx.lineTo(x2 * s, y2 * s); ctx.stroke(); },
      rect(x, y, w, h, o = {}) { set(o); ctx.beginPath(); if (o.r && ctx.roundRect) ctx.roundRect(x * s, y * s, w * s, h * s, o.r * s); else ctx.rect(x * s, y * s, w * s, h * s); finish(o); },
      circle(x, y, r, o = {}) { set(o); ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2); finish(o); },
      text(str, x, y, o = {}) {
        ctx.save(); ctx.font = fontStr(o.pt || 11, o.bold); ctx.fillStyle = o.color || "#000"; ctx.textAlign = o.align || "left"; ctx.textBaseline = "alphabetic";
        ctx.translate(x * s, y * s); if (o.angle) ctx.rotate(-o.angle * Math.PI / 180); ctx.fillText(String(str), 0, 0); ctx.restore();
      },
      path(ops, o = {}) {
        set(o); ctx.beginPath();
        for (const op of ops) {
          if (op[0] === "M") ctx.moveTo(op[1] * s, op[2] * s);
          else if (op[0] === "L") ctx.lineTo(op[1] * s, op[2] * s);
          else if (op[0] === "C") ctx.bezierCurveTo(op[1] * s, op[2] * s, op[3] * s, op[4] * s, op[5] * s, op[6] * s);
          else if (op[0] === "Z") ctx.closePath();
        }
        finish(o);
      },
      image(img, x, y, w, h) { if (img.el) ctx.drawImage(img.el, x * s, y * s, w * s, h * s); }
    };
  }

  /* Wraps a painter; every op's box is checked against `safe` (set per page). */
  function recorder(inner) {
    const issues = []; let safe = null, page = 0; const tol = 0.005;
    const chk = (x0, y0, x1, y1, what) => {
      if (!safe) return;
      if (x0 < safe.x - tol || y0 < safe.y - tol || x1 > safe.x + safe.w + tol || y1 > safe.y + safe.h + tol)
        issues.push({ page: page + 1, what, box: [x0, y0, x1, y1].map(v => +v.toFixed(3)) });
    };
    const r = Object.create(inner);
    Object.assign(r, {
      issues, setPage(i, box) { page = i; safe = box; },
      line(x1, y1, x2, y2, o) { chk(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2), "line"); inner.line(x1, y1, x2, y2, o); },
      rect(x, y, w, h, o) { chk(x, y, x + w, y + h, "rect"); inner.rect(x, y, w, h, o); },
      circle(x, y, rr, o) { chk(x - rr, y - rr, x + rr, y + rr, "circle"); inner.circle(x, y, rr, o); },
      text(str, x, y, o = {}) {
        const w = inner.textWidth(str, o.pt || 11, o.bold), h = (o.pt || 11) * PT;
        const x0 = o.align === "center" ? x - w / 2 : o.align === "right" ? x - w : x;
        chk(x0, y - h * 0.75, x0 + w, y + h * 0.22, "text: " + str); inner.text(str, x, y, o);
      },
      path(ops, o) {
        let a = [1e9, 1e9, -1e9, -1e9];
        ops.forEach(op => { for (let k = 1; k < op.length; k += 2) { a[0] = Math.min(a[0], op[k]); a[1] = Math.min(a[1], op[k + 1]); a[2] = Math.max(a[2], op[k]); a[3] = Math.max(a[3], op[k + 1]); } });
        if (ops.length) chk(a[0], a[1], a[2], a[3], "path"); inner.path(ops, o);
      },
      image(img, x, y, w, h) { chk(x, y, x + w, y + h, "image"); inner.image(img, x, y, w, h); }
    });
    return r;
  }

  P.Painters = { pdf, canvas, recorder, approxWidth, rgb };
})();
