// =============================================================================
// xr/Panel3D.js  —  a raycast-selectable 3D UI panel (canvas-textured plane)
// =============================================================================
// A tiny, dependency-light in-VR widget toolkit. One <canvas> is painted with a
// glassy panel + rounded-rect buttons and shown on a single PlaneGeometry, so the
// whole control surface is ONE mesh that a controller laser can raycast. The hit
// is resolved from the intersection's UV (no per-button meshes), which keeps it
// cheap and crisp on the Quest 3.
//
// Used by XRMenu to build the wrist COMMAND PANEL and the in-VR KEYBOARD; nothing
// here knows about sessions or input — it only draws + reports which button a
// (u,v) hit lands on. The owner wires button.onSelect() callbacks.
//
//   const p = new Panel3D({ widthM: 0.26, heightM: 0.34 });
//   p.setButtons([{ id, nx, ny, nw, nh, label, sub?, color?, onSelect }]);  // norm rects
//   p.mesh                         -> THREE.Mesh (add to the scene graph)
//   p.setHoverByUV(uv)             -> highlight the button under uv (uv from raycast)
//   p.clearHover()
//   p.selectAtUV(uv)               -> fire that button's onSelect(); true if handled
//   p.setBanner(text)              -> top status/echo line (e.g. typed text)
//   p.dispose()
// =============================================================================

import * as THREE from 'three';

// Palette mirrors the 2D HUD so VR + desktop feel like one product.
const COL = {
  panel: 'rgba(13, 16, 26, 0.92)',
  panelEdge: 'rgba(255, 255, 255, 0.14)',
  btn: 'rgba(255, 255, 255, 0.06)',
  btnEdge: 'rgba(255, 255, 255, 0.12)',
  btnHover: 'rgba(124, 108, 255, 0.55)',
  btnHoverEdge: 'rgba(176, 108, 255, 0.95)',
  accent: '#7c6cff',
  text: '#eef0f6',
  sub: 'rgba(238, 240, 246, 0.62)',
  banner: 'rgba(255, 255, 255, 0.04)',
};

export class Panel3D {
  /**
   * @param {{widthM:number, heightM:number, ppm?:number, title?:string}} opts
   *   widthM/heightM = physical size in meters; ppm = canvas pixels per meter.
   */
  constructor({ widthM, heightM, ppm = 2048, title = '' }) {
    this.widthM = widthM;
    this.heightM = heightM;
    this.title = title;

    this.cw = Math.max(2, Math.round(widthM * ppm));
    this.ch = Math.max(2, Math.round(heightM * ppm));

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.cw;
    this.canvas.height = this.ch;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.texture.minFilter = THREE.LinearFilter;

    const geo = new THREE.PlaneGeometry(widthM, heightM);
    const mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      toneMapped: false, // UI colors are authored sRGB; don't tone-map them
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'Panel3D';
    this.mesh.renderOrder = 10; // draw UI over the world
    this.mesh.userData.panel = this; // so a raycast hit can find us

    this._buttons = [];
    this._hover = -1;
    this._banner = '';

    this.draw();
  }

  /**
   * Define the buttons. Each rect is NORMALIZED (0..1) in panel space with the
   * origin at the TOP-LEFT (matches canvas coords). `color` overrides the resting
   * fill (e.g. a red Exit). `onSelect` is invoked by selectAtUV().
   * @param {Array<{id?:string,nx:number,ny:number,nw:number,nh:number,label:string,sub?:string,color?:string,onSelect?:Function}>} list
   */
  setButtons(list) {
    this._buttons = Array.isArray(list) ? list.slice() : [];
    this._hover = -1;
    this.draw();
    return this;
  }

  /** Update a single button's label/sub in place (e.g. Speak <-> Listening). */
  updateButton(id, patch) {
    const b = this._buttons.find((x) => x.id === id);
    if (!b) return;
    Object.assign(b, patch || {});
    this.draw();
  }

  /** Set the top banner line (status / typed-text echo). '' hides it. */
  setBanner(text) {
    const t = text == null ? '' : String(text);
    if (t === this._banner) return;
    this._banner = t;
    this.draw();
  }

  // --- hit-testing (UV space from a raycast against this.mesh) ----------------
  _indexAtUV(uv) {
    if (!uv) return -1;
    // PlaneGeometry UV: (0,0) bottom-left, (1,1) top-right. Canvas y is top-down.
    const px = uv.x * this.cw;
    const py = (1 - uv.y) * this.ch;
    for (let i = 0; i < this._buttons.length; i++) {
      const b = this._buttons[i];
      const x = b.nx * this.cw;
      const y = b.ny * this.ch;
      const w = b.nw * this.cw;
      const h = b.nh * this.ch;
      if (px >= x && px <= x + w && py >= y && py <= y + h) return i;
    }
    return -1;
  }

  /** Highlight the button under uv. Returns true if the hover changed (redrawn). */
  setHoverByUV(uv) {
    const i = this._indexAtUV(uv);
    if (i === this._hover) return false;
    this._hover = i;
    this.draw();
    return true;
  }

  /** True if uv currently lands on an interactive button. */
  isOverButton(uv) {
    return this._indexAtUV(uv) >= 0;
  }

  clearHover() {
    if (this._hover === -1) return;
    this._hover = -1;
    this.draw();
  }

  /** Fire the onSelect() of the button under uv. Returns true if one ran. */
  selectAtUV(uv) {
    const i = this._indexAtUV(uv);
    if (i < 0) return false;
    const b = this._buttons[i];
    if (b && typeof b.onSelect === 'function') {
      try {
        b.onSelect(b);
      } catch (err) {
        console.warn('[Panel3D] button onSelect threw:', err);
      }
      return true;
    }
    return false;
  }

  // --- drawing ---------------------------------------------------------------
  draw() {
    const ctx = this.ctx;
    const W = this.cw;
    const H = this.ch;
    ctx.clearRect(0, 0, W, H);

    // Panel background (glassy rounded card).
    const pad = Math.round(W * 0.012);
    this._roundRect(pad, pad, W - 2 * pad, H - 2 * pad, Math.round(W * 0.03));
    ctx.fillStyle = COL.panel;
    ctx.fill();
    ctx.lineWidth = Math.max(2, Math.round(W * 0.004));
    ctx.strokeStyle = COL.panelEdge;
    ctx.stroke();

    let topY = pad + Math.round(H * 0.012);

    // Title.
    if (this.title) {
      ctx.fillStyle = COL.sub;
      ctx.font = `700 ${Math.round(H * 0.032)}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(this.title.toUpperCase(), pad + Math.round(W * 0.04), topY + Math.round(H * 0.006));
      topY += Math.round(H * 0.05);
    }

    // Banner (status / typed echo).
    if (this._banner) {
      const bx = pad + Math.round(W * 0.03);
      const bw = W - 2 * bx;
      const bh = Math.round(H * 0.085);
      const by = topY;
      this._roundRect(bx, by, bw, bh, Math.round(bh * 0.22));
      ctx.fillStyle = COL.banner;
      ctx.fill();
      ctx.fillStyle = COL.text;
      ctx.font = `600 ${Math.round(bh * 0.46)}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const txt = this._fit(this._banner, bw - Math.round(W * 0.04), ctx.font);
      ctx.fillText(txt, bx + Math.round(W * 0.02), by + bh / 2);
    }

    // Buttons.
    for (let i = 0; i < this._buttons.length; i++) {
      this._drawButton(this._buttons[i], i === this._hover);
    }

    this.texture.needsUpdate = true;
  }

  _drawButton(b, hover) {
    const ctx = this.ctx;
    const x = b.nx * this.cw;
    const y = b.ny * this.ch;
    const w = b.nw * this.cw;
    const h = b.nh * this.ch;
    const r = Math.min(w, h) * 0.22;

    this._roundRect(x, y, w, h, r);
    if (hover) {
      ctx.fillStyle = COL.btnHover;
      ctx.fill();
      ctx.lineWidth = Math.max(2, Math.round(this.cw * 0.004));
      ctx.strokeStyle = COL.btnHoverEdge;
      ctx.stroke();
    } else {
      ctx.fillStyle = b.color || COL.btn;
      ctx.fill();
      ctx.lineWidth = Math.max(1, Math.round(this.cw * 0.0025));
      ctx.strokeStyle = COL.btnEdge;
      ctx.stroke();
    }

    ctx.fillStyle = COL.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const hasSub = !!b.sub;
    const labelSize = Math.round(h * (b.big ? 0.5 : hasSub ? 0.3 : 0.34));
    ctx.font = `700 ${labelSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
    const label = this._fit(b.label, w - h * 0.2, ctx.font);
    const cy = hasSub ? y + h * 0.4 : y + h * 0.5;
    ctx.fillText(label, x + w / 2, cy);

    if (hasSub) {
      ctx.fillStyle = COL.sub;
      ctx.font = `600 ${Math.round(h * 0.2)}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      ctx.fillText(this._fit(b.sub, w - h * 0.2, ctx.font), x + w / 2, y + h * 0.72);
    }
  }

  _roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /** Truncate text with an ellipsis to fit maxWidth at the ctx's current font. */
  _fit(text, maxWidth, font) {
    const ctx = this.ctx;
    if (font) ctx.font = font;
    let t = String(text == null ? '' : text);
    if (ctx.measureText(t).width <= maxWidth) return t;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
    return `${t}…`;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
