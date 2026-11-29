/* Theme pack: Cosy Christmas (stub v0.1.0). Proves swapping: same base pages, different accents.
   Reuses Cosy Kawaii's icons and adds a few festive ones. Seasonal — publish by October for Christmas.
   Lisa's Midjourney Christmas colouring PNGs can go in ./colouring/ (01.png … 12.png) or be uploaded in the app. */
(() => {
  const base = CBB.Planner.Themes.get("cosy-kawaii");
  const icons = Object.assign({}, base ? base.icons : {}, {
    gift: ["M16 40 L84 40 L84 88 L16 88 Z", "M10 26 L90 26 L90 40 L10 40 Z", "M50 26 L50 88", "M50 26 Q34 6 28 18 Q24 28 50 26 Q66 6 72 18 Q76 28 50 26"],
    candy: ["M40 92 L40 30 Q40 10 58 10 Q76 10 76 28 L76 34 L64 34 L64 28 Q64 22 58 22 Q52 22 52 30 L52 92 Z", "M40 48 L52 40 M40 64 L52 56 M40 80 L52 72 M53 16 L60 24"],
    snowman: [{ c: [50, 68, 24] }, { c: [50, 32, 16] }, { c: [44, 29, 2.5], fill: true }, { c: [56, 29, 2.5], fill: true }, "M50 33 L64 36 L50 38 Z", "M44 40 Q50 44 56 40", { c: [50, 60, 2.5], fill: true }, { c: [50, 72, 2.5], fill: true }],
    bell: ["M50 12 C30 14 28 34 28 52 L18 72 L82 72 L72 52 C72 34 70 14 50 12 Z", { c: [50, 80, 7] }, "M44 12 Q50 4 56 12"],
    cornerHolly: ["M6 40 Q6 6 40 6", "M14 30 Q22 18 34 14 Q30 22 34 30 Q24 28 14 30 Z", { c: [36, 34, 4] }, { c: [44, 30, 4] }, { c: [40, 40, 4] }, { c: [60, 10, 2.5], fill: true }, { c: [10, 60, 2.5], fill: true }]
  });
  CBB.Planner.Themes.register({
    id: "christmas", name: "Cosy Christmas (stub)", version: "0.1.0",
    titleLine: "Cozy Christmas", coverTitle: "Cozy Christmas", coverSubtitle: "Planner",
    coverBlurb: ["A snug, festive planner for your whole year.", "Year, month and week at a glance,", "and a colouring page to open every month."],
    palette: { primary: "#1B6B45", secondary: "#F3E3D3", soft: "#FFF6EC", accent: "#C0392B", ink: "#3B1F1A" },
    lineWeight: 1,
    frame: { style: "double", radius: 0.18, width: 1.2 },
    slots: {
      "corner": "cornerHolly",
      "header.left": ["tree", "gift", "bell", "snowflake"],
      "header.right": ["snowflake", "candy", "star", "gift"],
      "footer": "snowflake",
      "box.icon": ["snowflake", "star", "heart", "gift"],
      "weekday": ["snowflake", "bell", "gift", "tree", "star", "candy", "cup"],
      "mood": ["moodGreat", "moodGood", "moodOk", "moodMeh", "moodSad"],
      "water": "drop", "habit": "gift", "hero": "snowman",
      "colouring.motif": ["snowman", "heart", "flower", "cloud", "flower", "sun", "star", "sun", "leaf", "moon", "leaf", "tree"],
      "colouring.scatter": ["snowflake", "star", "gift", "candy", "bell", "snowflake", "star", "heart"]
    },
    colouring: {},
    icons
  });
})();
