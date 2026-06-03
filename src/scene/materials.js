// =============================================================================
// materials.js  —  shared PBR material / geometry / procedural-texture library.
// =============================================================================
// Phase 1 helper (graphics agent). Centralizes material + geometry creation so
// Apartment.js can build a richly furnished space while REUSING GPU resources
// (cached geometries, cached materials, procedural canvas textures generated
// once). This keeps the scene efficient enough for ~60fps.
//
// Nothing here touches the locked contracts; it is a pure utility used by
// Apartment.js (and only referenced from files this agent owns).
// =============================================================================

import * as THREE from 'three';

const HAS_DOM = typeof document !== 'undefined';

/** Small deterministic PRNG so procedural textures look the same every load. */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

export class MaterialLibrary {
  constructor() {
    this._geo = new Map();
    this._mat = new Map();
    this._tex = new Map();
  }

  // ---------------------------------------------------------------------------
  // geometry cache (reuse identical shapes across furniture)
  // ---------------------------------------------------------------------------
  geo(key, make) {
    let g = this._geo.get(key);
    if (!g) {
      g = make();
      this._geo.set(key, g);
    }
    return g;
  }

  box(w, h, d) {
    return this.geo(`box:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`, () => new THREE.BoxGeometry(w, h, d));
  }

  roundedBox(w, h, d, r = 0.04, seg = 2) {
    // A soft-edged box reads far nicer for cushions / appliances than a hard box.
    return this.geo(`rbox:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${r.toFixed(3)}:${seg}`, () => {
      const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
      const pos = g.attributes.position;
      const hw = w / 2;
      const hh = h / 2;
      const hd = d / 2;
      const v = new THREE.Vector3();
      const inner = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        inner.set(
          Math.min(Math.max(v.x, -hw + r), hw - r),
          Math.min(Math.max(v.y, -hh + r), hh - r),
          Math.min(Math.max(v.z, -hd + r), hd - r)
        );
        const dir = v.clone().sub(inner);
        if (dir.lengthSq() > 1e-9) {
          dir.setLength(r);
          v.copy(inner).add(dir);
          pos.setXYZ(i, v.x, v.y, v.z);
        }
      }
      g.computeVertexNormals();
      return g;
    });
  }

  cyl(rt, rb, h, seg = 24) {
    return this.geo(`cyl:${rt.toFixed(3)}:${rb.toFixed(3)}:${h.toFixed(3)}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  }

  sphere(r, seg = 20) {
    return this.geo(`sph:${r.toFixed(3)}:${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, seg >> 1)));
  }

  plane(w, h) {
    return this.geo(`pl:${w.toFixed(3)}:${h.toFixed(3)}`, () => new THREE.PlaneGeometry(w, h));
  }

  // ---------------------------------------------------------------------------
  // material cache
  // ---------------------------------------------------------------------------
  mat(key, make) {
    let m = this._mat.get(key);
    if (!m) {
      m = make();
      this._mat.set(key, m);
    }
    return m;
  }

  /** Cached MeshStandardMaterial keyed by a stable string. */
  std(key, params) {
    return this.mat(key, () => new THREE.MeshStandardMaterial(params));
  }

  /** Solid-color painted/matte surface (walls, ceiling, trims). */
  paint(color, roughness = 0.92, metalness = 0.0) {
    return this.std(`paint:${color}:${roughness}:${metalness}`, { color, roughness, metalness });
  }

  /** Painted/lacquered furniture wood (solid color, slightly glossy). */
  wood(color, roughness = 0.55) {
    return this.std(`wood:${color}:${roughness}`, { color, roughness, metalness: 0.0 });
  }

  /** Fabric (sofa, bedding, cushions) — matte, no spec highlights. */
  fabric(color, roughness = 0.95) {
    return this.std(`fab:${color}:${roughness}`, { color, roughness, metalness: 0.0 });
  }

  /** Brushed / painted metal (appliances, frames, legs). */
  metal(color, roughness = 0.35, metalness = 0.9) {
    return this.std(`met:${color}:${roughness}:${metalness}`, { color, roughness, metalness });
  }

  /** Polished chrome (faucets, handles). */
  chrome() {
    return this.std('chrome', { color: 0xeef1f5, roughness: 0.12, metalness: 1.0 });
  }

  /** Glossy ceramic (toilet, sink, vases, lamp bases). */
  ceramic(color = 0xfbfbff, roughness = 0.18) {
    return this.std(`cer:${color}:${roughness}`, { color, roughness, metalness: 0.0 });
  }

  /** Transparent glass (windows, shower, table tops). */
  glass(color = 0xbfd6e6, opacity = 0.18) {
    return this.mat(`glass:${color}:${opacity}`, () =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.04,
        metalness: 0.0,
        transmission: 0.0,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
  }

  /** Emissive material for lamp shades / screens (drives subtle bloom). */
  emissive(color, intensity = 2.2) {
    return this.mat(`emis:${color}:${intensity}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: color,
        emissiveIntensity: intensity,
        roughness: 0.6,
        metalness: 0.0,
      })
    );
  }

  /** Unlit bright "daylight" seen through a window. */
  sky() {
    return this.mat('sky', () => new THREE.MeshBasicMaterial({ map: this.skyTexture(), toneMapped: true }));
  }

  /** Foliage for plants. */
  leaf(color = 0x3f7d3a) {
    return this.std(`leaf:${color}`, { color, roughness: 0.7, metalness: 0.0, side: THREE.DoubleSide });
  }

  // ---------------------------------------------------------------------------
  // textured PBR materials (procedural canvas maps, generated once)
  // ---------------------------------------------------------------------------
  woodFloor() {
    return this.mat('floor:wood', () =>
      new THREE.MeshStandardMaterial({
        map: this.woodTexture(6, 6),
        color: 0xffffff,
        roughness: 0.6,
        metalness: 0.0,
      })
    );
  }

  tileFloor(key, repeat, color = 0xffffff) {
    return this.mat(`floor:tile:${key}`, () => {
      const tex = this.tileTexture();
      const t = tex ? tex.clone() : null;
      if (t) {
        t.needsUpdate = true;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(repeat, repeat);
        t.colorSpace = THREE.SRGBColorSpace;
      }
      return new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.35, metalness: 0.0 });
    });
  }

  counter() {
    return this.mat('counter:stone', () =>
      new THREE.MeshStandardMaterial({
        map: this.marbleTexture(),
        color: 0xffffff,
        roughness: 0.25,
        metalness: 0.0,
      })
    );
  }

  rug(color1, color2) {
    return this.mat(`rug:${color1}:${color2}`, () =>
      new THREE.MeshStandardMaterial({
        map: this.rugTexture(color1, color2),
        roughness: 1.0,
        metalness: 0.0,
      })
    );
  }

  artwork(seed) {
    return this.mat(`art:${seed}`, () =>
      new THREE.MeshStandardMaterial({ map: this.artTexture(seed), roughness: 0.5, metalness: 0.0 })
    );
  }

  // ---------------------------------------------------------------------------
  // procedural textures
  // ---------------------------------------------------------------------------
  tex(key, make) {
    let t = this._tex.get(key);
    if (!t) {
      t = make();
      this._tex.set(key, t);
    }
    return t;
  }

  woodTexture(repeatX = 4, repeatY = 4) {
    return this.tex(`tex:wood:${repeatX}:${repeatY}`, () => {
      if (!HAS_DOM) return null;
      const S = 512;
      const c = makeCanvas(S);
      const x = c.getContext('2d');
      const r = makeRng(1337);
      const plankH = 74;
      x.fillStyle = '#6c4a30';
      x.fillRect(0, 0, S, S);
      for (let py = -plankH; py < S; py += plankH) {
        const tone = 26 + r() * 34;
        x.fillStyle = `rgb(${(96 + tone) | 0},${(64 + tone * 0.62) | 0},${(40 + tone * 0.4) | 0})`;
        x.fillRect(0, py, S, plankH - 3);
        for (let i = 0; i < 46; i++) {
          x.strokeStyle = `rgba(54,34,20,${0.04 + r() * 0.09})`;
          x.lineWidth = 1;
          const gy = py + r() * plankH;
          x.beginPath();
          x.moveTo(0, gy);
          x.bezierCurveTo(S * 0.33, gy + (r() - 0.5) * 7, S * 0.66, gy + (r() - 0.5) * 7, S, gy);
          x.stroke();
        }
        x.fillStyle = 'rgba(20,12,7,0.55)';
        x.fillRect(0, py + plankH - 3, S, 3);
        const breaks = 1 + ((r() * 2) | 0);
        for (let b = 1; b <= breaks; b++) {
          const bx = (b / (breaks + 1)) * S + (r() - 0.5) * 60;
          x.fillStyle = 'rgba(20,12,7,0.5)';
          x.fillRect(bx, py, 2, plankH - 3);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    });
  }

  tileTexture() {
    return this.tex('tex:tile', () => {
      if (!HAS_DOM) return null;
      const S = 512;
      const c = makeCanvas(S);
      const x = c.getContext('2d');
      const r = makeRng(99);
      const n = 4;
      const cell = S / n;
      x.fillStyle = '#c9ccd2';
      x.fillRect(0, 0, S, S);
      for (let iy = 0; iy < n; iy++) {
        for (let ix = 0; ix < n; ix++) {
          const v = 222 + (r() * 22 - 11);
          x.fillStyle = `rgb(${v | 0},${(v + 2) | 0},${(v + 6) | 0})`;
          x.fillRect(ix * cell + 3, iy * cell + 3, cell - 6, cell - 6);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1, 1);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    });
  }

  marbleTexture() {
    return this.tex('tex:marble', () => {
      if (!HAS_DOM) return null;
      const S = 512;
      const c = makeCanvas(S);
      const x = c.getContext('2d');
      const r = makeRng(7);
      x.fillStyle = '#f2f1ee';
      x.fillRect(0, 0, S, S);
      for (let v = 0; v < 22; v++) {
        x.strokeStyle = `rgba(120,120,128,${0.05 + r() * 0.12})`;
        x.lineWidth = 0.6 + r() * 1.6;
        let px = r() * S;
        let py = 0;
        x.beginPath();
        x.moveTo(px, py);
        while (py < S) {
          px += (r() - 0.5) * 60;
          py += 18 + r() * 26;
          x.lineTo(px, py);
        }
        x.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    });
  }

  rugTexture(color1 = '#b5483b', color2 = '#e9ddc7') {
    return this.tex(`tex:rug:${color1}:${color2}`, () => {
      if (!HAS_DOM) return null;
      const S = 256;
      const c = makeCanvas(S);
      const x = c.getContext('2d');
      x.fillStyle = color1;
      x.fillRect(0, 0, S, S);
      x.strokeStyle = color2;
      x.lineWidth = 10;
      x.strokeRect(16, 16, S - 32, S - 32);
      x.lineWidth = 3;
      x.strokeRect(30, 30, S - 60, S - 60);
      // central diamond motif
      x.save();
      x.translate(S / 2, S / 2);
      x.rotate(Math.PI / 4);
      x.fillStyle = color2;
      x.fillRect(-44, -44, 88, 88);
      x.fillStyle = color1;
      x.fillRect(-28, -28, 56, 56);
      x.restore();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    });
  }

  skyTexture() {
    return this.tex('tex:sky', () => {
      if (!HAS_DOM) return null;
      const S = 256;
      const c = makeCanvas(S);
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, '#aacbf0');
      g.addColorStop(0.55, '#d6e7f7');
      g.addColorStop(1, '#f3f1e6');
      x.fillStyle = g;
      x.fillRect(0, 0, S, S);
      // soft sun glow
      const rg = x.createRadialGradient(S * 0.72, S * 0.28, 4, S * 0.72, S * 0.28, 90);
      rg.addColorStop(0, 'rgba(255,250,235,0.95)');
      rg.addColorStop(1, 'rgba(255,250,235,0)');
      x.fillStyle = rg;
      x.fillRect(0, 0, S, S);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
  }

  artTexture(seed = 1) {
    return this.tex(`tex:art:${seed}`, () => {
      if (!HAS_DOM) return null;
      const S = 256;
      const c = makeCanvas(S);
      const x = c.getContext('2d');
      const r = makeRng(seed * 911 + 13);
      const palettes = [
        ['#e8e2d6', '#2c5f6f', '#d98b54', '#c0403b'],
        ['#f0ece3', '#3b4a6b', '#9bb4c4', '#cf7d4a'],
        ['#ece7df', '#6b7d4a', '#bcae6a', '#8a4f3d'],
      ];
      const pal = palettes[seed % palettes.length];
      x.fillStyle = pal[0];
      x.fillRect(0, 0, S, S);
      for (let i = 0; i < 7; i++) {
        x.fillStyle = pal[1 + ((r() * 3) | 0)];
        const w = 30 + r() * 120;
        const h = 30 + r() * 120;
        x.globalAlpha = 0.55 + r() * 0.4;
        x.fillRect(r() * (S - w), r() * (S - h), w, h);
      }
      x.globalAlpha = 1;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
  }
}
