/* Cosy Puzzle Creator — seeded random numbers. Same seed = same puzzle, always. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  function hash(str) {            // xmur3 string hash -> uint32
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  }
  function RNG(seed) {
    let a = typeof seed === "number" ? seed >>> 0 : hash(String(seed));
    const r = {
      next() {                     // mulberry32
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      int(n) { return Math.floor(r.next() * n); },
      range(lo, hi) { return lo + r.int(hi - lo + 1); },
      chance(p) { return r.next() < p; },
      pick(arr) { return arr[r.int(arr.length)]; },
      shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = r.int(i + 1);
          const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }
        return arr;
      },
      shuffled(arr) { return r.shuffle(arr.slice()); },
      fork(label) { return RNG(hash(String(label)) ^ Math.floor(r.next() * 4294967296)); }
    };
    return r;
  }
  NS.hash = hash;
  NS.RNG = RNG;
  NS.types = NS.types || {};
})(typeof window !== "undefined" ? window : globalThis);
