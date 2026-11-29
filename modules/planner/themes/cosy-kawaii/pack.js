/* Theme pack: Cosy Kawaii (v1.0.0). Copy this folder to make a new version — change id/name, swap the icons
   or the slot picks below, and list the folder in ../index.js. Icons are stroke-only line art in a 0–100 box:
   a string is a stroked SVG path, {d, fill:true} is a solid shape (eyes, tiny dots), {c:[cx,cy,r]} is a circle.
   Monthly colouring pictures: drop PNGs into ./colouring/ named 01.png … 12.png and list them under "colouring",
   or upload them in the Planner Maker screen (uploads win). Without a picture the pack's placeholder art is used. */
CBB.Planner.Themes.register({
  id: "cosy-kawaii",
  name: "Cosy Kawaii",
  version: "1.0.0",
  titleLine: "Cozy Kawaii",
  coverTitle: "Cozy Kawaii",
  coverSubtitle: "Planner",
  coverBlurb: [
    "A soft, happy planner for your whole year.",
    "Year, month and week at a glance, plus a",
    "colouring page to open every month.",
    "Little cats, clouds and stars on every page."
  ],
  palette: { primary: "#1557C0", secondary: "#8ED9DE", soft: "#D7F4F6", accent: "#F6B8C8", ink: "#1A1850" },
  lineWeight: 1,
  frame: { style: "rounded", radius: 0.22, width: 1.2, dots: 0.5 },
  slots: {
    "corner": "cornerCloud",
    "header.left": ["star", "cloud", "heart", "sparkle"],
    "header.right": ["heart", "star", "cat", "cloud"],
    "footer": "sparkle",
    "box.icon": ["heart", "star", "cloud", "sparkle", "flower"],
    "weekday": ["sun", "moon", "cloud", "flower", "star", "heart", "cup"],
    "mood": ["moodGreat", "moodGood", "moodOk", "moodMeh", "moodSad"],
    "water": "drop",
    "habit": "star",
    "hero": "cat",
    "colouring.motif": ["snowflake", "heart", "flower", "cloud", "flower", "sun", "star", "sun", "leaf", "moon", "leaf", "tree"],
    "colouring.scatter": ["star", "heart", "cloud", "sparkle", "flower", "heart", "star", "moon"]
  },
  colouring: {},
  icons: {
    star: ["M50 8 L61.8 37.8 L93.7 39.8 L69 60.2 L77 91.2 L50 74 L23 91.2 L31 60.2 L6.3 39.8 L38.2 37.8 Z"],
    heart: ["M50 86 C22 66 8 48 13 31 C18 15 40 12 50 30 C60 12 82 15 87 31 C92 48 78 66 50 86 Z"],
    cloud: ["M24 72 C9 72 7 52 21 48 C19 32 39 25 48 37 C55 22 79 25 79 43 C93 43 95 72 78 72 Z"],
    sparkle: ["M50 6 Q54 46 94 50 Q54 54 50 94 Q46 54 6 50 Q46 46 50 6 Z"],
    flower: [{ c: [50, 26, 14] }, { c: [73, 43, 14] }, { c: [64, 70, 14] }, { c: [36, 70, 14] }, { c: [27, 43, 14] }, { c: [50, 50, 10] }],
    sun: [{ c: [50, 50, 22] }, "M80 50 L94 50 M71.2 71.2 L81.1 81.1 M50 80 L50 94 M28.8 71.2 L18.9 81.1 M20 50 L6 50 M28.8 28.8 L18.9 18.9 M50 20 L50 6 M71.2 28.8 L81.1 18.9",
      { c: [42, 47, 2.5], fill: true }, { c: [58, 47, 2.5], fill: true }, "M43 56 Q50 62 57 56"],
    moon: ["M62 12 C36 15 20 38 26 62 C32 84 58 94 80 80 C56 80 40 62 44 41 C47 28 54 18 62 12 Z", { c: [44, 52, 2.2], fill: true }, "M47 62 Q51 65 55 62"],
    cup: ["M18 34 L72 34 L66 80 Q65 86 59 86 L31 86 Q25 86 24 80 Z", "M72 44 Q90 44 88 58 Q86 70 69 68", "M36 24 Q32 18 36 12 M48 24 Q44 18 48 12 M60 24 Q56 18 60 12",
      { c: [39, 56, 2.5], fill: true }, { c: [53, 56, 2.5], fill: true }, "M42 64 Q46 68 50 64"],
    drop: ["M50 10 C40 32 25 46 25 63 C25 79 37 90 50 90 C63 90 75 79 75 63 C75 46 60 32 50 10 Z", "M38 62 Q38 74 48 78"],
    cat: [
      "M20 42 L22 12 L40 27 Q50 24 60 27 L78 12 L80 42 Q88 60 78 74 Q66 88 50 88 Q34 88 22 74 Q12 60 20 42 Z",
      "M26 22 L28 34 M74 22 L72 34",
      { c: [37, 52, 4], fill: true }, { c: [63, 52, 4], fill: true },
      "M47 60 L53 60 L50 64 Z", "M42 67 Q46 72 50 66 Q54 72 58 67",
      "M10 58 L30 61 M10 66 L30 66 M90 58 L70 61 M90 66 L70 66",
      "M28 70 L31 66 M33 71 L36 67 M64 71 L67 67 M69 70 L72 66"
    ],
    moodGreat: [{ c: [50, 50, 42] }, "M33 44 Q38 37 43 44 M57 44 Q62 37 67 44", "M30 58 Q50 80 70 58 Z"],
    moodGood: [{ c: [50, 50, 42] }, { c: [37, 43, 4], fill: true }, { c: [63, 43, 4], fill: true }, "M34 60 Q50 74 66 60"],
    moodOk: [{ c: [50, 50, 42] }, { c: [37, 43, 4], fill: true }, { c: [63, 43, 4], fill: true }, "M36 64 L64 64"],
    moodMeh: [{ c: [50, 50, 42] }, "M31 44 L43 44 M57 44 L69 44", "M36 66 Q43 60 50 66 Q57 72 64 66"],
    moodSad: [{ c: [50, 50, 42] }, { c: [37, 43, 4], fill: true }, { c: [63, 43, 4], fill: true }, "M34 70 Q50 56 66 70", "M70 50 Q66 58 70 62 Q74 58 70 50 Z"],
    snowflake: ["M50 50 L50 8 M50 24.8 L42 13.3 M50 24.8 L58 13.3 M50 50 L86.4 29 M71.8 37.4 L77.7 24.7 M71.8 37.4 L85.8 38.6 M50 50 L86.4 71 M71.8 62.6 L85.8 61.4 M71.8 62.6 L77.7 75.3 M50 50 L50 92 M50 75.2 L58 86.7 M50 75.2 L42 86.7 M50 50 L13.6 71 M28.2 62.6 L22.3 75.3 M28.2 62.6 L14.2 61.4 M50 50 L13.6 29 M28.2 37.4 L14.2 38.6 M28.2 37.4 L22.3 24.7", { c: [50, 50, 7] }],
    leaf: ["M16 84 C16 42 46 14 86 14 C86 54 58 84 16 84 Z", "M16 84 L68 32 M40 60 L40 44 M40 60 L56 60 M54 46 L54 34 M54 46 L66 46"],
    tree: ["M50 8 L70 36 L60 36 L78 60 L64 60 L84 84 L16 84 L36 60 L22 60 L40 36 L30 36 Z", "M44 84 L44 94 L56 94 L56 84", { c: [46, 50, 3] }, { c: [58, 68, 3] }, { c: [38, 72, 3] }, { c: [54, 34, 3] }],
    /* Corner piece drawn for the top-left corner; the base mirrors it into the other three. */
    cornerCloud: ["M6 40 Q6 6 40 6", "M14 46 C6 46 6 34 14 33 C13 24 25 21 29 28 C33 20 46 22 45 32 C52 33 52 46 44 46 Z", { c: [56, 12, 3.5], fill: true }, { c: [70, 10, 2.5], fill: true }, { c: [10, 58, 3.5], fill: true }, { c: [10, 72, 2.5], fill: true }]
  }
});
