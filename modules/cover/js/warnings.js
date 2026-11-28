/* Pre-flight checks for the cover: image resolution, safe zones, spine text, barcode area, tiny text. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const TEXT = ["textbox", "i-text", "text", "curvedText"];
  const isText = o => TEXT.indexOf(o.type) >= 0;
  const D = 300;

  const inch = v => v * D;
  const rectPx = r => r && { x: inch(r.x), y: inch(r.y), w: inch(r.w), h: inch(r.h) };
  function inside(b, r, tol) {
    return b.left >= r.x - tol && b.top >= r.y - tol && b.left + b.width <= r.x + r.w + tol && b.top + b.height <= r.y + r.h + tol;
  }
  function overlap(b, r) { return b.left < r.x + r.w && b.left + b.width > r.x && b.top < r.y + r.h && b.top + b.height > r.y; }
  const label = o => (o.data && o.data.name) || (isText(o) ? '"' + String(o.text || "").replace(/\s+/g, " ").slice(0, 24) + '"' : o.type);

  function check(objects, spec) {
    const out = [];
    const add = (level, text, obj) => out.push({ level, text, obj: obj || null });
    spec.warnings.forEach(w => add(w.level === "info" ? "info" : "error", w.text));
    const S = { front: rectPx(spec.frontSafe), back: rectPx(spec.backSafe), spine: rectPx(spec.spineSafe) };
    const spineR = rectPx(spec.spineRect), backP = rectPx(spec.back), frontP = rectPx(spec.front), bar = rectPx(spec.barcode);
    let hasBarcode = false, hasContent = false;
    objects.forEach(o => {
      if (!o.visible) return;
      const role = o.data && o.data.role;
      if (role === "barcode-placeholder" || role === "isbn") hasBarcode = true;
      if (role !== "bg") hasContent = true;
      const b = o.getBoundingRect(true, true);
      if (o.type === "image" && o.data && o.data.assetId && role !== "isbn") {
        const dpi = Math.min(D * o.width / o.getScaledWidth(), D * o.height / o.getScaledHeight());
        if (dpi < D - 1) {
          const tgt = o.data.target === "wrap" ? "full wrap" : (o.data.target || "this image");
          add(dpi < 150 ? "warn" : "info", `${label(o)} is ${Math.round(dpi)} DPI at print size (KDP wants 300). ${dpi < 150 ? "It will look soft in print. Use a bigger or upscaled image, or shrink it." : "Fine for most art, but upscale it if you can."}`, o);
        }
      }
      if (isText(o)) {
        const pt = o.fontSize * Math.abs(o.scaleY || 1) * 72 / D;
        if (pt < 7) add("warn", `${label(o)} is ${pt.toFixed(1)} pt. KDP asks for at least 7 pt.`, o);
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        const isSpine = role === "spine";
        if (isSpine && !spec.spineTextAllowed) { add("error", `Spine text "${label(o)}" will get the cover rejected: KDP needs at least ${CBB.CoverKDP.MIN_SPINE_TEXT_PAGES} pages.`, o); return; }
        let zone = null, name = "";
        if (isSpine || (cx > spineR.x && cx < spineR.x + spineR.w)) { zone = S.spine; name = "spine safe area"; }
        else if (cx >= frontP.x - 1 && cx <= frontP.x + frontP.w + 1 && cy >= 0) { zone = S.front; name = "front safe zone"; }
        else if (cx >= backP.x - 1 && cx <= backP.x + backP.w + 1) { zone = S.back; name = "back safe zone"; }
        if (!zone) { if (b.left < 0 || b.top < 0 || b.left + b.width > spec.W * D || b.top + b.height > spec.H * D || true) add("error", `${label(o)} sits outside the safe zone (in the bleed or margin, where it may be trimmed).`, o); }
        else if (!inside(b, zone, 1.5)) add("error", `${label(o)} goes outside the ${name}.`, o);
        if (role !== "barcode-label" && overlap(b, bar) && role !== "isbn") add("warn", `${label(o)} overlaps the barcode area. KDP puts a white barcode box there.`, o);
      } else if (role !== "bg" && role !== "barcode-placeholder" && role !== "isbn" && o.type !== "image" && role !== "spine-band" && overlap(b, bar) && o.data && o.data.warnBarcode) {
        add("info", `${label(o)} overlaps the barcode area.`, o);
      }
    });
    if (!hasContent) add("info", "Nothing on the cover yet. Add an image or load the sample cover to try it out.");
    else if (!hasBarcode) add("info", "No barcode box. KDP will add a white barcode in the barcode area, so keep it plain there (or add the placeholder).");
    return out;
  }
  CBB.CoverChecks = { check, isText };
})();
