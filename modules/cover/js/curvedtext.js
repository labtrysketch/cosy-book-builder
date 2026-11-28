/* fabric.CurvedText: single-line text bent along an arc (sweep in degrees, negative = smile). */
(() => {
  const f = window.fabric;
  if (!f) return;
  const mctx = document.createElement("canvas").getContext("2d");
  const PROPS = ["text", "fontFamily", "fontSize", "fontWeight", "fontStyle", "arc", "charSpacing", "outlineColor", "outlineWidth"];

  f.CurvedText = f.util.createClass(f.Object, {
    type: "curvedText",
    text: "Curved text", fontFamily: "Fredoka", fontSize: 140, fontWeight: "700", fontStyle: "normal",
    arc: 140, charSpacing: 0, outlineColor: "#ffffff", outlineWidth: 0,
    fill: "#22206B", objectCaching: false, strokeWidth: 0, stroke: null, lockScalingFlip: true,
    initialize(text, options) {
      this.callSuper("initialize", options || {});
      if (text != null) this.text = text;
      this._recalc();
    },
    _font() { return `${this.fontStyle} ${this.fontWeight} ${this.fontSize}px "${this.fontFamily}"`; },
    _recalc() {
      mctx.font = this._font();
      const chars = Array.from(this.text || " ");
      const adv = chars.map(c => mctx.measureText(c).width + this.charSpacing);
      const total = Math.max(1, adv.reduce((a, b) => a + b, 0) - this.charSpacing);
      const theta = (this.arc || 0) * Math.PI / 180;
      const straight = Math.abs(theta) < 0.02;
      const R = straight ? 0 : total / theta;
      let pos = -total / 2, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      const fs = this.fontSize, pad = (this.outlineWidth || 0) + 2;
      const layout = chars.map((ch, i) => {
        const s = pos + adv[i] / 2 - this.charSpacing / 2 * 0; pos += adv[i];
        let x = s, y = 0, rot = 0;
        if (!straight) { const a = s / R; x = R * Math.sin(a); y = R * (1 - Math.cos(a)); rot = a; }
        const hw = (adv[i] - this.charSpacing) / 2, top = -fs * 0.9, bot = fs * 0.3;
        [[-hw, top], [hw, top], [-hw, bot], [hw, bot]].forEach(([px, py]) => {
          const cx = x + px * Math.cos(rot) - py * Math.sin(rot), cy = y + px * Math.sin(rot) + py * Math.cos(rot);
          if (cx < minX) minX = cx; if (cx > maxX) maxX = cx; if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
        });
        return { ch, x, y, rot };
      });
      this._layout = layout;
      this._off = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
      this.width = maxX - minX + pad * 2; this.height = maxY - minY + pad * 2;
      this.dirty = true; this.setCoords();
    },
    set(key, value) {
      this.callSuper("set", key, value);
      const k = typeof key === "object" ? Object.keys(key) : [key];
      if (k.some(x => PROPS.indexOf(x) >= 0) && this._layout) this._recalc();
      return this;
    },
    _render(ctx) {
      ctx.font = this._font(); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.lineJoin = "round"; ctx.miterLimit = 2;
      ctx.translate(-this._off.x, -this._off.y);
      const ow = this.outlineWidth || 0;
      const fillStyle = this.fill && this.fill.toLive ? this.fill.toLive(ctx, this) : (this.fill || "#000");
      this._layout.forEach(c => {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
        if (ow > 0) { ctx.strokeStyle = this.outlineColor; ctx.lineWidth = ow * 2; ctx.strokeText(c.ch, 0, 0); }
        ctx.fillStyle = fillStyle; ctx.fillText(c.ch, 0, 0);
        ctx.restore();
      });
    },
    toObject(extra) { return f.util.object.extend(this.callSuper("toObject", extra), PROPS.reduce((o, k) => { o[k] = this[k]; return o; }, {})); }
  });
  f.CurvedText.fromObject = function (object, callback) {
    const o = f.util.object.clone(object);
    const t = new f.CurvedText(o.text, o);
    callback && callback(t);
    return t;
  };
  f.CurvedText.PROPS = PROPS;
})();
