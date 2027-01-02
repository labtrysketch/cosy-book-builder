/* Puzzle Creator add-on: let the browser paint and handle taps between puzzles and PDF pages. */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  NS.yieldToBrowser = function yieldToBrowser() {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(resolve, 0));
      else setTimeout(resolve, 0);
    });
  };
})(typeof window !== "undefined" ? window : globalThis);
