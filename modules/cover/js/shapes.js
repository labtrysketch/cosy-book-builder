/* Palette, Google Fonts, shapes, stickers and background patterns for the cover designer. */
(() => {
  const CBB = (window.CBB = window.CBB || {});

  const PALETTE = [
    ["Robin's egg", "#6FD6D2"], ["Robin light", "#BDEEEA"], ["Sky", "#8EC5FF"], ["Cobalt", "#1557C0"], ["Cobalt deep", "#0D3E94"],
    ["Indigo", "#2C2A7A"], ["Midnight", "#1A1850"], ["Lavender", "#C9B8F5"], ["Blush", "#FFC4D6"], ["Peach", "#FFB89E"],
    ["Butter", "#FFE59A"], ["Mint", "#B8EBCB"], ["Cream", "#FFF6E3"], ["White", "#FFFFFF"], ["Cocoa", "#6B4A3A"], ["Black", "#111111"]
  ];

  /* [css family, label, weights?] family list; `v` = has bold 700 available */
  const FONTS = [
    ["Fredoka", true], ["Baloo 2", true], ["Quicksand", true], ["Pacifico"], ["Chewy"], ["Comfortaa", true], ["Patrick Hand"],
    ["Nunito", true], ["Sniglet"], ["Grandstander", true], ["Delius"], ["Boogaloo"], ["Bubblegum Sans"], ["Itim"],
    ["Cherry Bomb One"], ["Mochiy Pop One"], ["Short Stack"], ["Indie Flower"], ["Caveat", true], ["Dancing Script", true],
    ["Shadows Into Light"], ["Gaegu", true], ["Kalam", true], ["Amatic SC", true], ["Satisfy"], ["Great Vibes"], ["Lobster"],
    ["Merienda", true], ["Playfair Display", true], ["Lora", true], ["DM Serif Display"], ["Abril Fatface"], ["Fraunces", true],
    ["Poppins", true], ["Montserrat", true], ["Bebas Neue"], ["Righteous"], ["Luckiest Guy"], ["Londrina Solid"]
  ].map(a => ({ family: a[0], bold: !!a[1] }));

  function loadFonts() {
    if (CBB._fontsLinked) return;
    CBB._fontsLinked = true;
    FONTS.forEach(f => {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=" + encodeURIComponent(f.family).replace(/%20/g, "+") + (f.bold ? ":wght@400;700" : "") + "&display=swap";
      document.head.appendChild(l);
    });
  }
  /* Resolve when the font is usable on a canvas (or after a short timeout). */
  function ensureFont(family, weight, style) {
    const spec = `${style || "normal"} ${weight || "400"} 40px "${family}"`;
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([document.fonts.load(spec, "Aa Bb 123").catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  }

  /* ---- shape path data in a 100 x 100 box ---- */
  const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  function starPath(n, ro, ri, rot) {
    let d = "";
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? ri : ro, a = Math.PI * i / n + (rot || -Math.PI / 2);
      d += (i ? "L" : "M") + (50 + r * Math.cos(a)).toFixed(2) + " " + (50 + r * Math.sin(a)).toFixed(2);
    }
    return d + "Z";
  }
  function scallop(n, r, amp) {
    let d = ""; const steps = n * 12;
    for (let i = 0; i <= steps; i++) {
      const a = 2 * Math.PI * i / steps, rr = r - amp + amp * Math.abs(Math.cos(n * a / 2));
      d += (i ? "L" : "M") + (50 + rr * Math.cos(a)).toFixed(2) + " " + (50 + rr * Math.sin(a)).toFixed(2);
    }
    return d + "Z";
  }
  const flower = (() => { let d = ""; for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; d += circ(50 + 26 * Math.cos(a), 50 + 26 * Math.sin(a), 19); } return d + circ(50, 50, 16); })();
  const paw = circ(50, 66, 22) + circ(18, 44, 11) + circ(38, 22, 11) + circ(62, 22, 11) + circ(82, 44, 11);

  const SHAPES = [
    { id: "rect", label: "Square", kind: "rect" },
    { id: "rounded", label: "Rounded", kind: "rounded" },
    { id: "circle", label: "Circle", kind: "circle" },
    { id: "ellipse", label: "Oval", kind: "ellipse" },
    { id: "pill", label: "Pill", kind: "pill" },
    { id: "triangle", label: "Triangle", kind: "triangle" },
    { id: "line", label: "Line", kind: "line" },
    { id: "heart", label: "Heart", d: "M50 90C22 68 6 50 6 33 6 19 17 9 30 9c9 0 16 5 20 12 4-7 11-12 20-12 13 0 24 10 24 24 0 17-16 35-44 57Z" },
    { id: "star", label: "Star", d: starPath(5, 48, 20) },
    { id: "sparkle", label: "Sparkle", d: "M50 3C54 32 68 46 97 50 68 54 54 68 50 97 46 68 32 54 3 50 32 46 46 32 50 3Z" },
    { id: "cloud", label: "Cloud", d: "M26 76C12 76 3 66 3 55c0-11 8-19 20-20C25 21 36 12 49 12c13 0 23 8 26 20 13 0 22 10 22 22 0 12-9 22-21 22Z" },
    { id: "flower", label: "Flower", d: flower },
    { id: "moon", label: "Moon", d: "M64 5C32 8 10 32 10 60c0 22 17 36 38 36 18 0 34-9 42-24-26 6-52-6-52-32 0-14 7-26 26-35Z" },
    { id: "ribbon", label: "Ribbon", d: "M0 26h15V18h70v8h15L88 46l12 20H85v8H15v-8H0l12-20Z" },
    { id: "banner", label: "Banner", d: "M4 22C30 14 70 30 96 22V70C70 78 30 62 4 70Z" },
    { id: "scallop", label: "Scalloped", d: scallop(16, 49, 4) },
    { id: "burst", label: "Seal", d: starPath(22, 49, 42, 0) },
    { id: "bubble", label: "Speech", d: "M16 10h68c8 0 12 4 12 12v34c0 8-4 12-12 12H50L30 92l2-24H16C8 68 4 64 4 56V22c0-8 4-12 12-12Z" },
    { id: "paw", label: "Paw", d: paw },
    { id: "leaf", label: "Leaf", d: "M8 92C8 42 38 10 94 6 94 62 62 92 8 92Z" },
    { id: "diamond", label: "Diamond", d: "M50 4L96 50 50 96 4 50Z" },
    { id: "hex", label: "Hexagon", d: "M26 6h48l24 44-24 44H26L2 50Z" },
    { id: "arch", label: "Arch", d: "M8 96V50C8 24 27 6 50 6s42 18 42 44v46Z" }
  ];

  /* ---- background patterns (small tiles drawn on a canvas) ---- */
  const PATTERNS = [
    { id: "dots", label: "Polka dots" }, { id: "stripes", label: "Stripes" }, { id: "gingham", label: "Gingham" },
    { id: "hearts", label: "Hearts" }, { id: "stars", label: "Stars" }, { id: "waves", label: "Waves" }
  ];
  function patternTile(id, c1, c2, size) {
    const s = size || 120, c = document.createElement("canvas"); c.width = c.height = s;
    const x = c.getContext("2d");
    x.fillStyle = c1; x.fillRect(0, 0, s, s); x.fillStyle = c2; x.strokeStyle = c2;
    if (id === "dots") { x.beginPath(); x.arc(s / 4, s / 4, s * 0.11, 0, 7); x.arc(s * 0.75, s * 0.75, s * 0.11, 0, 7); x.fill(); }
    else if (id === "stripes") { x.fillRect(0, 0, s / 2, s); }
    else if (id === "gingham") { x.globalAlpha = 0.5; x.fillRect(0, 0, s / 2, s); x.fillRect(0, 0, s, s / 2); }
    else if (id === "hearts" || id === "stars") {
      [[s / 4, s / 4], [s * 0.75, s * 0.75]].forEach(([cx, cy]) => {
        const d = (id === "hearts" ? SHAPES.find(h => h.id === "heart") : SHAPES.find(h => h.id === "star")).d;
        x.save(); x.translate(cx - s * 0.1, cy - s * 0.1); x.scale(s * 0.2 / 100, s * 0.2 / 100); x.fill(new Path2D(d)); x.restore();
      });
    } else if (id === "waves") { x.lineWidth = s * 0.06; x.lineCap = "round"; for (const yy of [s * 0.25, s * 0.75]) { x.beginPath(); x.moveTo(0, yy); x.bezierCurveTo(s * 0.25, yy - s * 0.18, s * 0.25, yy - s * 0.18, s * 0.5, yy); x.bezierCurveTo(s * 0.75, yy + s * 0.18, s * 0.75, yy + s * 0.18, s, yy); x.stroke(); } }
    return c;
  }

  CBB.CoverAssets = { PALETTE, FONTS, SHAPES, PATTERNS, patternTile, loadFonts, ensureFont };
})();
