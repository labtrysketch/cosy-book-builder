/* Planner Maker base layer: the fixed Day Planner structure. Every page type reserves the same named
   accent slots (frame, corner.*, header.left/right, footer.*, box.icon, weekday, mood, water, habit, hero,
   colouring.<month>) so a theme pack only decorates and never moves dates or lines. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});
  const Dt = () => P.Dates, Th = () => P.Themes;
  const PAGE = { w: 8.5, h: 11 };
  const OUTER = 0.5;          // top, bottom and outside margin (KDP minimum is 0.25 without bleed)
  const GUTTER_EXTRA = 0.125; // added on top of KDP's minimum inside margin for the page count
  const LINE = { color: "#6b6b6b", w: 0.5 };
  const INK = { color: "#000", w: 0.9 };
  const EDITIONS = {
    daily: { id: "daily", label: "Daily edition (page a day)", daily: true },
    weekly: { id: "weekly", label: "Weekly edition", daily: false }
  };

  /* ---------- page plan ---------- */
  function plan(opt) {
    const D = Dt(), y = opt.year || 2027, ws = opt.weekStart == null ? 1 : opt.weekStart;
    const daily = !!(EDITIONS[opt.edition] || EDITIONS.weekly).daily;
    const pages = [];
    const add = (type, data = {}) => pages.push(Object.assign({ type }, data));
    add("title"); add("yearHalf", { half: 0 }); add("yearHalf", { half: 1 }); add("nextYear");
    add("goals"); add("birthdays", { half: 0 }); add("birthdays", { half: 1 });
    const weeks = D.weeks(y, ws);
    for (let m = 0; m < 12; m++) {
      add("monthHello", { month: m }); add("colouring", { month: m }); add("monthGrid", { month: m }); add("monthNotes", { month: m });
      for (const wk of weeks.filter(w => w.month === m)) {
        add("weekLeft", { week: wk, month: m }); add("weekRight", { week: wk, month: m });
        if (daily) {
          wk.inYear.forEach(dt => add("day", { date: dt, month: m }));
          if (wk.inYear.length % 2) add("weekReview", { week: wk, month: m });
        }
      }
    }
    add("pixels"); add("yearReview"); add("contacts", { half: 0 }); add("contacts", { half: 1 });
    const notes = 6 + ((pages.length + 6) % 2);
    for (let i = 0; i < notes; i++) add("notes");
    return { pages, year: y, weekStart: ws, edition: daily ? "daily" : "weekly", weeks };
  }

  function safeBox(i, total) {
    const inside = CBB.KDP.insideMargin(total) + GUTTER_EXTRA, recto = i % 2 === 0;
    const left = recto ? inside : OUTER, right = recto ? OUTER : inside;
    return { x: left, y: OUTER, w: PAGE.w - left - right, h: PAGE.h - OUTER * 2, inside, recto };
  }

  /* ---------- helpers ---------- */
  function fit(p, str, pt, bold, maxW) { while (pt > 6 && p.textWidth(str, pt, bold) > maxW) pt -= 0.5; return pt; }
  function chrome(p, c, cb, title, sub, headerSlots) {
    const T = Th(), th = c.theme;
    T.drawFrame(p, th, cb);
    const cs = 0.58, ci = 0.08;
    T.drawSlot(p, th, "corner", { x: cb.x + ci, y: cb.y + ci, w: cs, h: cs });
    T.drawSlot(p, th, "corner", { x: cb.x + cb.w - ci - cs, y: cb.y + ci, w: cs, h: cs }, { flipX: true });
    T.drawSlot(p, th, "corner", { x: cb.x + ci, y: cb.y + cb.h - ci - cs, w: cs, h: cs }, { flipY: true });
    T.drawSlot(p, th, "corner", { x: cb.x + cb.w - ci - cs, y: cb.y + cb.h - ci - cs, w: cs, h: cs }, { flipX: true, flipY: true });
    if (title) {
      const maxW = cb.w - 2.9, pt = fit(p, title, 22, true, maxW);
      p.text(title, cb.x + cb.w / 2, cb.y + 0.6, { pt, bold: true, align: "center" });
      if (sub) p.text(sub, cb.x + cb.w / 2, cb.y + 0.86, { pt: fit(p, sub, 10, false, maxW), align: "center", color: "#333" });
      const hs = headerSlots || {};
      T.drawSlot(p, th, hs.left || "header.left", { x: cb.x + 0.85, y: cb.y + 0.2, w: 0.55, h: 0.55 }, { index: hs.li != null ? hs.li : (hs.index || 0) });
      T.drawSlot(p, th, hs.right || "header.right", { x: cb.x + cb.w - 1.4, y: cb.y + 0.2, w: 0.55, h: 0.55 }, { index: hs.ri != null ? hs.ri : (hs.index || 0) });
    }
    const n = String(c.index + 1), my = cb.y + cb.h - 0.2;
    p.text(n, cb.x + cb.w / 2, my, { pt: 9, align: "center" });
    T.drawSlot(p, th, "footer", { x: cb.x + cb.w / 2 - 0.5, y: my - 0.17, w: 0.2, h: 0.2 });
    T.drawSlot(p, th, "footer", { x: cb.x + cb.w / 2 + 0.3, y: my - 0.17, w: 0.2, h: 0.2 }, { flipX: true });
    return { x: cb.x + 0.3, y: cb.y + 1.05, w: cb.w - 0.6, h: cb.h - 1.05 - 0.5 };
  }
  /* A titled box. Slot "box.icon" sits in its top-right corner. */
  function box(p, c, x, y, w, h, title, o = {}) {
    p.rect(x, y, w, h, Object.assign({ r: 0.1 }, INK));
    let top = y + 0.1;
    if (title) {
      p.text(title, x + 0.12, y + 0.28, { pt: o.pt || 10, bold: true });
      Th().drawSlot(p, c.theme, "box.icon", { x: x + w - 0.34, y: y + 0.07, w: 0.24, h: 0.24 }, { index: c.boxN++ });
      top = y + 0.38;
    }
    const sp = o.spacing || 0.3;
    if (o.lines !== false) {
      for (let ly = top + sp; ly <= y + h - 0.08; ly += sp) {
        if (o.check) p.rect(x + 0.14, ly - 0.17, 0.14, 0.14, { r: 0.02, color: "#000", w: 0.6 });
        p.line(x + (o.check ? 0.36 : 0.14), ly, x + w - 0.14, ly, LINE);
      }
    }
    return { top };
  }
  function miniCal(p, x, y, w, h, yr, m, ws, big) {
    const D = Dt(), rows = D.monthGrid(yr, m, ws), order = D.dowOrder(ws);
    p.rect(x, y, w, h, Object.assign({ r: 0.08 }, INK));
    const tpt = big ? 12 : 10, npt = big ? 9 : 7.5;
    p.text(D.MONTHS[m], x + w / 2, y + (big ? 0.3 : 0.25), { pt: tpt, bold: true, align: "center" });
    const cw = (w - 0.2) / 7, top = y + (big ? 0.52 : 0.43), rh = (h - (top - y) - 0.08) / 7;
    order.forEach((d, i) => p.text(D.DAYS[d][0], x + 0.1 + cw * (i + 0.5), top + rh * 0.6, { pt: npt - 1, bold: true, align: "center" }));
    rows.forEach((r, ri) => r.forEach((d, i) => { if (d) p.text(String(d), x + 0.1 + cw * (i + 0.5), top + rh * (ri + 1.65), { pt: npt, align: "center" }); }));
  }
  function dayBox(p, c, x, y, w, h, dt, i) {
    const D = Dt();
    p.rect(x, y, w, h, Object.assign({ r: 0.1 }, INK));
    Th().drawSlot(p, c.theme, "weekday", { x: x + 0.08, y: y + 0.05, w: 0.34, h: 0.34 }, { index: dt.getUTCDay() });
    p.text(D.DAYS[dt.getUTCDay()], x + 0.5, y + 0.29, { pt: 12, bold: true });
    p.text(D.short(dt) + (dt.getUTCFullYear() !== c.year ? ", " + dt.getUTCFullYear() : ""), x + w - 0.14, y + 0.29, { pt: 11, align: "right" });
    p.line(x + 0.1, y + 0.42, x + w - 0.1, y + 0.42, INK);
    for (let ly = y + 0.72; ly <= y + h - 0.08; ly += 0.3) p.line(x + 0.14, ly, x + w - 0.14, ly, LINE);
  }
  function checkRows(p, x, y, w, n, sp) {
    for (let i = 0; i < n; i++) { const ly = y + sp * (i + 1); p.rect(x, ly - 0.17, 0.14, 0.14, { r: 0.02, color: "#000", w: 0.6 }); p.line(x + 0.22, ly, x + w, ly, LINE); }
  }
  const weekTitle = (wk) => `${Dt().short(wk.start)} – ${Dt().short(wk.end)}`;

  /* ---------- placeholder colouring art (from the pack's icons) ---------- */
  function placeholderArt(p, c, b, m) {
    const th = c.theme, T = Th(), spots = [
      [0.06, 0.05, 0.16], [0.78, 0.04, 0.17], [0.05, 0.42, 0.13], [0.83, 0.38, 0.12], [0.08, 0.8, 0.15], [0.78, 0.8, 0.16],
      [0.3, 0.02, 0.1], [0.6, 0.9, 0.09], [0.32, 0.88, 0.1], [0.62, 0.03, 0.1]
    ];
    const side = Math.min(b.w, b.h);
    T.drawSlot(p, th, "colouring.motif", { x: b.x + b.w / 2 - side * 0.3, y: b.y + b.h * 0.14, w: side * 0.6, h: side * 0.6 }, { index: m, weight: 2.2 });
    T.drawSlot(p, th, "hero", { x: b.x + b.w / 2 - side * 0.17, y: b.y + b.h * 0.62, w: side * 0.34, h: side * 0.34 }, { weight: 2 });
    spots.forEach((s, i) => T.drawSlot(p, th, "colouring.scatter", { x: b.x + b.w * s[0], y: b.y + b.h * s[1], w: side * s[2], h: side * s[2] }, { index: i + m, weight: 1.8 }));
  }

  /* ---------- page painters ---------- */
  const R = {
    title(p, c, cb) {
      const b = chrome(p, c, cb, null), th = c.theme, mid = b.x + b.w / 2;
      p.text(th.titleLine || "My Planner", mid, b.y + 0.5, { pt: fit(p, th.titleLine || "", 26, true, b.w - 0.4), bold: true, align: "center" });
      p.text(String(c.year), mid, b.y + 1.75, { pt: 80, bold: true, align: "center" });
      p.text(c.edition === "daily" ? "Daily Planner" : "Weekly Planner", mid, b.y + 2.35, { pt: 24, align: "center" });
      Th().drawSlot(p, th, "hero", { x: mid - 1.5, y: b.y + 2.7, w: 3, h: 3 }, { weight: 2 });
      const ly = b.y + b.h - 1.6;
      p.text("This planner belongs to", mid, ly, { pt: 12, bold: true, align: "center" });
      p.line(b.x + 0.8, ly + 0.5, b.x + b.w - 0.8, ly + 0.5, LINE);
      p.text("If found, please return to", mid, ly + 0.95, { pt: 10, align: "center" });
      p.line(b.x + 0.8, ly + 1.4, b.x + b.w - 0.8, ly + 1.4, LINE);
    },
    yearHalf(p, c, cb, pg) {
      const b = chrome(p, c, cb, `${c.year} at a glance`, pg.half ? "July – December" : "January – June");
      const g = 0.25, w = (b.w - g) / 2, h = (b.h - g * 2) / 3;
      for (let i = 0; i < 6; i++) miniCal(p, b.x + (i % 2) * (w + g), b.y + Math.floor(i / 2) * (h + g), w, h, c.year, pg.half * 6 + i, c.weekStart, true);
    },
    nextYear(p, c, cb) {
      const y = c.year + 1, b = chrome(p, c, cb, `${y} preview`, "Plan ahead");
      const g = 0.18, w = (b.w - g * 2) / 3, h = (b.h - g * 3) / 4;
      for (let i = 0; i < 12; i++) miniCal(p, b.x + (i % 3) * (w + g), b.y + Math.floor(i / 3) * (h + g), w, h, y, i, c.weekStart, false);
    },
    goals(p, c, cb) {
      const b = chrome(p, c, cb, `${c.year} Goals`, "Dream it, plan it, do it");
      box(p, c, b.x, b.y, b.w, 1.0, `My word for ${c.year}`, { lines: false });
      const y2 = b.y + 1.15; box(p, c, b.x, y2, b.w, 2.9, "Big goals", { check: true, spacing: 0.4 });
      const y3 = y2 + 3.05; box(p, c, b.x, y3, b.w, 2.1, "First steps");
      const y4 = y3 + 2.25, w = (b.w - 0.2) / 2, h = b.y + b.h - y4;
      box(p, c, b.x, y4, w, h, "Things to try"); box(p, c, b.x + w + 0.2, y4, w, h, "Rewards");
    },
    birthdays(p, c, cb, pg) {
      const b = chrome(p, c, cb, "Birthdays & Holidays", pg.half ? "July – December" : "January – June");
      const g = 0.2, w = (b.w - g) / 2, h = (b.h - g * 2) / 3;
      for (let i = 0; i < 6; i++) box(p, c, b.x + (i % 2) * (w + g), b.y + Math.floor(i / 2) * (h + g), w, h, Dt().MONTHS[pg.half * 6 + i]);
    },
    pixels(p, c, cb) {
      const D = Dt(), b = chrome(p, c, cb, "Year in Pixels", "Colour or mark one square for each day");
      const legendH = 1.0, lab = 0.35, cw = (b.w - lab) / 12, rh = (b.h - legendH - 0.3) / 31, top = b.y + 0.3;
      for (let m = 0; m < 12; m++) p.text(D.MONTHS[m][0], b.x + lab + cw * (m + 0.5), b.y + 0.2, { pt: 9, bold: true, align: "center" });
      for (let d = 1; d <= 31; d++) {
        p.text(String(d), b.x + lab - 0.08, top + rh * (d - 0.3), { pt: 7, align: "right" });
        for (let m = 0; m < 12; m++) if (d <= D.daysInMonth(c.year, m)) p.rect(b.x + lab + cw * m + 0.04, top + rh * (d - 1) + 0.02, cw - 0.08, rh - 0.04, { r: 0.03, color: "#000", w: 0.5 });
      }
      const ly = b.y + b.h - legendH + 0.15, n = 5, lw = b.w / n;
      for (let i = 0; i < n; i++) {
        Th().drawSlot(p, c.theme, "mood", { x: b.x + lw * i + 0.08, y: ly + 0.1, w: 0.45, h: 0.45 }, { index: i });
        p.line(b.x + lw * i + 0.6, ly + 0.5, b.x + lw * (i + 1) - 0.12, ly + 0.5, LINE);
      }
    },
    colouring(p, c, cb, pg) {
      const D = Dt(), b = chrome(p, c, cb, D.MONTHS[pg.month], `${c.year} · colour me in`, { left: "colouring.motif", right: "colouring.motif", index: pg.month });
      const img = c.images && c.images[pg.month];
      if (img) {
        const ir = img.w / img.h, br = b.w / b.h; let w = b.w, h = b.h;
        if (ir > br) h = b.w / ir; else w = b.h * ir;
        p.image(img, b.x + (b.w - w) / 2, b.y + (b.h - h) / 2, w, h);
      } else placeholderArt(p, c, b, pg.month);
    },
    monthHello(p, c, cb, pg) {
      const D = Dt(), m = pg.month, b = chrome(p, c, cb, `Hello ${D.MONTHS[m]}`, "Intentions for the month", { left: "colouring.motif", right: "header.right", index: m });
      const g = 0.18, w = (b.w - g) / 2, h1 = 2.2;
      box(p, c, b.x, b.y, b.w, h1, "This month I'm excited about");
      const y2 = b.y + h1 + g, h2 = (b.h - h1 - g * 2) / 2;
      box(p, c, b.x, y2, w, h2, "Goals", { check: true, spacing: 0.36 }); box(p, c, b.x + w + g, y2, w, h2, "Self-care ideas");
      box(p, c, b.x, y2 + h2 + g, w, h2, "Birthdays & events"); box(p, c, b.x + w + g, y2 + h2 + g, w, h2, "Little joys");
    },
    monthGrid(p, c, cb, pg) {
      const D = Dt(), m = pg.month, b = chrome(p, c, cb, D.MONTHS[m], String(c.year), { left: "colouring.motif", right: "header.right", index: m });
      const rows = D.monthGrid(c.year, m, c.weekStart), order = D.dowOrder(c.weekStart);
      const cw = b.w / 7, hh = 0.32, rh = (b.h - hh) / rows.length;
      order.forEach((d, i) => p.text(D.DAYS[d].slice(0, 3).toUpperCase(), b.x + cw * (i + 0.5), b.y + 0.22, { pt: 9, bold: true, align: "center" }));
      p.rect(b.x, b.y + hh, b.w, b.h - hh, INK);
      for (let i = 1; i < 7; i++) p.line(b.x + cw * i, b.y + hh, b.x + cw * i, b.y + b.h, INK);
      for (let r = 1; r < rows.length; r++) p.line(b.x, b.y + hh + rh * r, b.x + b.w, b.y + hh + rh * r, INK);
      rows.forEach((row, r) => row.forEach((d, i) => { if (d) p.text(String(d), b.x + cw * i + 0.08, b.y + hh + rh * r + 0.24, { pt: 11, bold: true }); }));
    },
    monthNotes(p, c, cb, pg) {
      const D = Dt(), m = pg.month, b = chrome(p, c, cb, `${D.MONTHS[m]} plans`, "Notes · focus · habits", { left: "header.left", right: "colouring.motif", index: m });
      const habitsH = 1.95, topH = b.h - habitsH - 0.15, lw = b.w * 0.56;
      box(p, c, b.x, b.y, lw, topH, "Notes");
      const rx = b.x + lw + 0.2, rw = b.w - lw - 0.2, fh = topH * 0.42;
      box(p, c, rx, b.y, rw, fh, "Monthly focus");
      box(p, c, rx, b.y + fh + 0.15, rw, topH - fh - 0.15, "Important dates");
      const hy = b.y + topH + 0.15, n = D.daysInMonth(c.year, m);
      p.rect(b.x, hy, b.w, habitsH, Object.assign({ r: 0.1 }, INK));
      p.text("Habit tracker", b.x + 0.12, hy + 0.28, { pt: 10, bold: true });
      Th().drawSlot(p, c.theme, "habit", { x: b.x + b.w - 0.34, y: hy + 0.07, w: 0.24, h: 0.24 });
      const lab = 1.25, cw = (b.w - lab - 0.15) / 31, gy = hy + 0.5;
      for (let d = 1; d <= n; d++) p.text(String(d), b.x + lab + cw * (d - 0.5), gy, { pt: 5.5, align: "center" });
      for (let r = 0; r < 5; r++) {
        const ry = gy + 0.1 + r * 0.26;
        p.line(b.x + 0.12, ry + 0.22, b.x + lab - 0.1, ry + 0.22, LINE);
        for (let d = 1; d <= n; d++) p.rect(b.x + lab + cw * (d - 1) + 0.015, ry + 0.04, cw - 0.03, 0.18, { color: "#000", w: 0.4 });
      }
    },
    weekLeft(p, c, cb, pg) {
      const wk = pg.week, b = chrome(p, c, cb, `Week ${wk.n}`, weekTitle(wk), { index: wk.n });
      const g = 0.12, h = (b.h - g * 3) / 4;
      wk.days.slice(0, 4).forEach((dt, i) => dayBox(p, c, b.x, b.y + i * (h + g), b.w, h, dt, i));
    },
    weekRight(p, c, cb, pg) {
      const D = Dt(), wk = pg.week, b = chrome(p, c, cb, `Week ${wk.n}`, weekTitle(wk), { index: wk.n + 1 });
      const g = 0.12, dh = 1.45;
      wk.days.slice(4).forEach((dt, i) => dayBox(p, c, b.x, b.y + i * (dh + g), b.w, dh, dt, i + 4));
      const py = b.y + 3 * (dh + g), ph = 2.2, pw = b.w * 0.44;
      box(p, c, b.x, py, pw, ph, "Top priorities", { lines: false }); checkRows(p, b.x + 0.14, py + 0.38, pw - 0.28, 3, 0.45);
      box(p, c, b.x + pw + 0.15, py, b.w - pw - 0.15, ph, "To-do", { lines: false }); checkRows(p, b.x + pw + 0.29, py + 0.38, b.w - pw - 0.43, 6, 0.29);
      const hy = py + ph + g, hh = b.y + b.h - hy;
      p.rect(b.x, hy, b.w, hh, Object.assign({ r: 0.1 }, INK));
      p.text("Habits", b.x + 0.12, hy + 0.28, { pt: 10, bold: true });
      Th().drawSlot(p, c.theme, "habit", { x: b.x + b.w - 0.34, y: hy + 0.07, w: 0.24, h: 0.24 });
      const lab = b.w * 0.42, cw = (b.w - lab - 0.15) / 7, order = D.dowOrder(c.weekStart);
      order.forEach((d, i) => p.text(D.DAYS[d][0], b.x + lab + cw * (i + 0.5), hy + 0.28, { pt: 9, bold: true, align: "center" }));
      for (let r = 0; r < 3; r++) {
        const ry = hy + 0.62 + r * 0.27;
        if (ry > hy + hh - 0.08) break;
        p.line(b.x + 0.14, ry, b.x + lab - 0.15, ry, LINE);
        for (let i = 0; i < 7; i++) p.circle(b.x + lab + cw * (i + 0.5), ry - 0.07, 0.08, { color: "#000", w: 0.5 });
      }
    },
    day(p, c, cb, pg) {
      const D = Dt(), dt = pg.date, doy = D.dayOfYear(dt), left = D.daysInYear(c.year) - doy;
      const b = chrome(p, c, cb, D.DAYS[dt.getUTCDay()], `${D.long(dt)} · day ${doy} · ${left} to go`, { left: "weekday", li: dt.getUTCDay(), right: "colouring.motif", ri: pg.month });
      const lw = b.w * 0.54, hours = 16, sh = b.h;
      p.rect(b.x, b.y, lw, sh, Object.assign({ r: 0.1 }, INK));
      p.text("Schedule", b.x + 0.12, b.y + 0.28, { pt: 10, bold: true });
      const rh = (sh - 0.42) / hours;
      for (let i = 0; i < hours; i++) {
        const hr = 6 + i, y = b.y + 0.42 + rh * i, lbl = `${hr % 12 || 12} ${hr < 12 ? "AM" : "PM"}`;
        p.line(b.x + 0.1, y, b.x + lw - 0.1, y, i ? LINE : INK);
        p.text(lbl, b.x + 0.14, y + 0.2, { pt: 8, bold: true });
        p.line(b.x + 0.14 + 0.55, y + rh * 0.5, b.x + lw - 0.14, y + rh * 0.5, { color: "#9a9a9a", w: 0.35, dash: [1, 2] });
      }
      const rx = b.x + lw + 0.2, rw = b.w - lw - 0.2;
      let y = b.y;
      box(p, c, rx, y, rw, 1.55, "Top 3 priorities", { lines: false }); checkRows(p, rx + 0.14, y + 0.38, rw - 0.28, 3, 0.36); y += 1.7;
      box(p, c, rx, y, rw, 2.55, "To-do", { lines: false }); checkRows(p, rx + 0.14, y + 0.38, rw - 0.28, 7, 0.29); y += 2.7;
      const bottomH = 0.95 + 0.15 + 0.8, notesH = b.y + b.h - y - bottomH - 0.15;
      box(p, c, rx, y, rw, notesH, "Notes"); y += notesH + 0.15;
      p.rect(rx, y, rw, 0.95, Object.assign({ r: 0.1 }, INK)); p.text("Mood", rx + 0.12, y + 0.26, { pt: 10, bold: true });
      const mw = (rw - 0.2) / 5;
      for (let i = 0; i < 5; i++) Th().drawSlot(p, c.theme, "mood", { x: rx + 0.1 + mw * i + (mw - 0.45) / 2, y: y + 0.38, w: 0.45, h: 0.45 }, { index: i });
      y += 1.1;
      p.rect(rx, y, rw, 0.8, Object.assign({ r: 0.1 }, INK)); p.text("Water", rx + 0.12, y + 0.26, { pt: 10, bold: true });
      const ww = (rw - 0.2) / 8;
      for (let i = 0; i < 8; i++) Th().drawSlot(p, c.theme, "water", { x: rx + 0.1 + ww * i + (ww - 0.32) / 2, y: y + 0.36, w: 0.32, h: 0.32 }, { index: i });
    },
    weekReview(p, c, cb, pg) {
      const b = chrome(p, c, cb, "Week in review", `Week ${pg.week.n} · ${weekTitle(pg.week)}`);
      const g = 0.18, h = (b.h - g * 3) / 4;
      ["Wins this week", "Grateful for", "Next week I will", "Notes"].forEach((t, i) => box(p, c, b.x, b.y + i * (h + g), b.w, h, t));
    },
    yearReview(p, c, cb) {
      const b = chrome(p, c, cb, `${c.year} in review`, "Look back with kindness");
      const g = 0.18, h = (b.h - g * 3) / 4;
      ["Favourite memories", "Proudest moments", "Lessons learned", `Hello ${c.year + 1}`].forEach((t, i) => box(p, c, b.x, b.y + i * (h + g), b.w, h, t));
    },
    contacts(p, c, cb) {
      const b = chrome(p, c, cb, "Contacts", "Friends, family & favourite places");
      const n = 6, g = 0.14, h = (b.h - g * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const y = b.y + i * (h + g);
        p.rect(b.x, y, b.w, h, Object.assign({ r: 0.1 }, INK));
        Th().drawSlot(p, c.theme, "box.icon", { x: b.x + b.w - 0.34, y: y + 0.07, w: 0.24, h: 0.24 }, { index: i });
        ["Name", "Phone", "Email", "Address"].forEach((l, k) => {
          const ly = y + 0.32 + k * ((h - 0.4) / 4);
          p.text(l, b.x + 0.14, ly, { pt: 8, bold: true });
          p.line(b.x + 0.8, ly, b.x + b.w - (k ? 0.14 : 0.45), ly, LINE);
        });
      }
    },
    notes(p, c, cb) { const b = chrome(p, c, cb, "Notes", null); box(p, c, b.x, b.y, b.w, b.h, null, { spacing: 0.32 }); }
  };

  function renderPage(p, pl, i, ctx) {
    const pg = pl.pages[i], cb = safeBox(i, pl.pages.length);
    const c = Object.assign({ index: i, year: pl.year, weekStart: pl.weekStart, edition: pl.edition, boxN: 0 }, ctx);
    if (p.setPage) p.setPage(i, cb);
    (R[pg.type] || R.notes)(p, c, cb, pg);
  }
  function pageLabel(pg) {
    const D = Dt();
    if (pg.type === "day") return D.long(pg.date);
    if (pg.week) return `Week ${pg.week.n} (${weekTitle(pg.week)})`;
    if (pg.month != null) return `${D.MONTHS[pg.month]} ${pg.type}`;
    return pg.type;
  }

  P.Layout = { PAGE, OUTER, GUTTER_EXTRA, EDITIONS, plan, safeBox, renderPage, pageLabel, renderers: R };
})();
