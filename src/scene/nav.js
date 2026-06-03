// =============================================================================
// nav.js  —  navigation + collision model for the apartment (pure data + algos).
// =============================================================================
// This module is the single source of truth for:
//   - LAYOUT          : the apartment shell dimensions (also used by Apartment.js
//                       to BUILD the meshes, so colliders can never drift from the
//                       visible walls).
//   - colliders       : solid obstacles as axis-aligned rectangles in the XZ plane
//                       (every wall SEGMENT, with doorway gaps left open, plus the
//                       footprint of every large piece of furniture). Each entry is
//                       { minX, maxX, minZ, maxZ, type:'wall'|'furniture', name }.
//   - walkableBounds  : the interior floor rectangle.
//   - doorways        : the open gaps that connect rooms (rect + center).
//   - rooms           : labelled rectangles (for a "which room am I in" hint).
//   - navWaypoints    : a coarse room/doorway graph (an aid; the engine routes on
//                       the finer grid below, but this documents the connectivity).
//   - NavGrid         : an occupancy grid + 8-way A* with corner-cut prevention,
//                       line-of-sight path smoothing, and nearest-free-cell search.
//   - resolveCollision: circle-vs-AABB penetration resolver (the per-step safety
//                       net that lets the body slide along walls and never clip).
//
// NOTHING here imports three.js or touches the DOM, so it is safe to import from
// node (deterministic tests) and from the PoseEngine without dragging in WebGL.
// =============================================================================

// ---- shell dimensions (mirrors what Apartment.js draws) ---------------------
export const LAYOUT = {
  minX: -6,
  maxX: 6,
  minZ: -4.5,
  maxZ: 4.5,
  ceil: 2.7,
  t: 0.12, // wall thickness
  bedDivX: -1.0, // bedroom divider (runs along Z)
  bedDivZ: -0.9, // bedroom front wall (runs along X)
  bathDivX: 3.3, // bathroom divider (runs along Z)
  bathDivZ: -1.7, // bathroom front wall (runs along X)
};

// The body is treated as a small circle in the XZ plane for all nav/collision.
export const BODY_RADIUS = 0.25;

const L = LAYOUT;
const HT = L.t / 2; // half wall thickness

const rect = (minX, maxX, minZ, maxZ, type, name) => ({ minX, maxX, minZ, maxZ, type, name });

// ---- doorway openings (must match the gaps cut in Apartment._buildShell) -----
// Bedroom front wall (EW @ bedDivZ) opening x∈[-2.45,-1.6].
// Bathroom front wall (EW @ bathDivZ) opening x∈[4.2,5.0].
const BED_DOOR = { min: -2.45, max: -1.6 };
const BATH_DOOR = { min: 4.2, max: 5.0 };

// ---- WALL colliders ---------------------------------------------------------
// Perimeter walls are solid at floor level (their window/door openings start well
// above the floor, except the front door which simply leads OUTSIDE — we keep the
// perimeter solid so the body never wanders off the map). Interior dividers are
// split into the segments on either side of their walk-through doorway.
const WALLS = [
  // perimeter
  rect(L.minX - HT, L.minX + HT, L.minZ - HT, L.maxZ + HT, 'wall', 'wallLeft'),
  rect(L.maxX - HT, L.maxX + HT, L.minZ - HT, L.maxZ + HT, 'wall', 'wallRight'),
  rect(L.minX - HT, L.maxX + HT, L.minZ - HT, L.minZ + HT, 'wall', 'wallBack'),
  rect(L.minX - HT, L.maxX + HT, L.maxZ - HT, L.maxZ + HT, 'wall', 'wallFront'),

  // bedroom (back-left): solid vertical divider + front wall split by the doorway
  rect(L.bedDivX - HT, L.bedDivX + HT, L.minZ, L.bedDivZ, 'wall', 'bedDivider'),
  rect(L.minX, BED_DOOR.min, L.bedDivZ - HT, L.bedDivZ + HT, 'wall', 'bedFrontLeft'),
  rect(BED_DOOR.max, L.bedDivX, L.bedDivZ - HT, L.bedDivZ + HT, 'wall', 'bedFrontRight'),

  // bathroom (back-right): solid vertical divider + front wall split by the doorway
  rect(L.bathDivX - HT, L.bathDivX + HT, L.minZ, L.bathDivZ, 'wall', 'bathDivider'),
  rect(L.bathDivX, BATH_DOOR.min, L.bathDivZ - HT, L.bathDivZ + HT, 'wall', 'bathFrontLeft'),
  rect(BATH_DOOR.max, L.maxX, L.bathDivZ - HT, L.bathDivZ + HT, 'wall', 'bathFrontRight'),
];

// ---- FURNITURE colliders ----------------------------------------------------
// Footprints (XZ AABBs) read off the meshes built in Apartment.js. Small / soft /
// against-the-wall items (lamps, plants, pouf, bar stools, nightstands, rugs,
// baseboards) are left out so the rooms stay navigable; every large solid the
// body could realistically clip into is included.
const FURNITURE = [
  // living room
  rect(-1.05, -0.05, 1.1, 3.7, 'furniture', 'sofa'), // base+backrest @ cx=-0.55,cz=2.4
  rect(-3.1, -2.1, 2.1, 2.7, 'furniture', 'coffeeTable'), // @ (-2.6,2.4) 1.0x0.6
  rect(-5.91, -5.49, 1.3, 3.5, 'furniture', 'tvConsole'), // @ (-5.7,2.4) 0.42x2.2
  rect(-5.15, -3.65, 3.86, 4.44, 'furniture', 'bookshelf'), // @ (-4.4,4.18) 1.5 wide
  // kitchen
  rect(-0.95, 3.25, -4.44, -3.8, 'furniture', 'kitchenCounter'), // back-wall run (incl. fridge/stove/sink)
  rect(0.05, 1.95, -2.83, -1.97, 'furniture', 'kitchenIsland'), // @ (1.0,-2.4) 1.9x0.85
  // dining
  rect(1.15, 2.65, -0.95, -0.05, 'furniture', 'diningTable'), // @ (1.9,-0.5) 1.5x0.9
  // bedroom
  rect(-4.35, -2.65, -4.4, -2.3, 'furniture', 'bed'), // base @ (-3.5,-3.35) 1.7x2.1
  rect(-5.94, -5.34, -2.8, -1.2, 'furniture', 'wardrobe'), // @ (-5.64,-2.0) 0.6x1.6
  rect(-1.62, -1.06, -4.0, -2.8, 'furniture', 'desk'), // @ (-1.34,-3.4) 0.55x1.2
  // bathroom
  rect(3.78, 4.22, -4.44, -3.84, 'furniture', 'toilet'), // tank+bowl+base @ x=4.0, against back wall
  rect(5.4, 5.94, -2.92, -1.88, 'furniture', 'vanity'), // cabinet+counter @ x=5.94-0.27=5.67 (0.54 wide)
  rect(4.875, 5.925, -4.45, -3.45, 'furniture', 'shower'), // tray @ (5.4,-3.95) 1.05x1.0
];

/** All solid obstacles (walls first, then furniture). */
export const colliders = [...WALLS, ...FURNITURE];

/** The interior floor rectangle (inside the perimeter walls). */
export const walkableBounds = {
  minX: L.minX + HT,
  maxX: L.maxX - HT,
  minZ: L.minZ + HT,
  maxZ: L.maxZ - HT,
};

/** Open gaps that connect rooms — { name, rect, center, connects }. */
export const doorways = [
  {
    name: 'bedroomDoor',
    rect: rect(BED_DOOR.min, BED_DOOR.max, L.bedDivZ - HT, L.bedDivZ + HT, 'doorway', 'bedroomDoor'),
    center: { x: (BED_DOOR.min + BED_DOOR.max) / 2, z: L.bedDivZ },
    connects: ['main', 'bedroom'],
  },
  {
    name: 'bathroomDoor',
    rect: rect(BATH_DOOR.min, BATH_DOOR.max, L.bathDivZ - HT, L.bathDivZ + HT, 'doorway', 'bathroomDoor'),
    center: { x: (BATH_DOOR.min + BATH_DOOR.max) / 2, z: L.bathDivZ },
    connects: ['main', 'bathroom'],
  },
];

/** Labelled room rectangles (for a compact "current room" hint). */
export const rooms = [
  { name: 'bedroom', rect: rect(L.minX + HT, L.bedDivX - HT, L.minZ + HT, L.bedDivZ - HT) },
  { name: 'bathroom', rect: rect(L.bathDivX + HT, L.maxX - HT, L.minZ + HT, L.bathDivZ - HT) },
  { name: 'kitchen', rect: rect(L.bedDivX, L.bathDivX, L.minZ + HT, -1.9) },
  { name: 'dining', rect: rect(0.4, L.maxX - HT, L.bathDivZ, L.maxZ - HT) },
  { name: 'living', rect: rect(L.minX + HT, 0.4, L.bedDivZ, L.maxZ - HT) },
];

/**
 * Coarse waypoint graph (room centers + doorway points + adjacency). The engine
 * routes on the finer NavGrid below; this is exported as documentation of the
 * room connectivity and as an aid for anything that wants a quick high-level route.
 */
export const navWaypoints = {
  nodes: {
    livingCenter: { x: -2.4, z: 1.6 },
    diningCenter: { x: 2.2, z: 1.0 },
    kitchenCenter: { x: 1.0, z: -3.2 },
    hub: { x: 0.2, z: 0.4 },
    bedroomDoor: { x: -2.025, z: -0.9 },
    bedroomCenter: { x: -3.0, z: -1.6 },
    bathroomDoor: { x: 4.6, z: -1.7 },
    bathroomCenter: { x: 4.4, z: -2.6 },
  },
  edges: [
    ['livingCenter', 'hub'],
    ['diningCenter', 'hub'],
    ['kitchenCenter', 'hub'],
    ['livingCenter', 'bedroomDoor'],
    ['bedroomDoor', 'bedroomCenter'],
    ['diningCenter', 'bathroomDoor'],
    ['kitchenCenter', 'bathroomDoor'],
    ['bathroomDoor', 'bathroomCenter'],
  ],
};

// -----------------------------------------------------------------------------
// helpers
// -----------------------------------------------------------------------------
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const SQRT2 = Math.SQRT2;

/** Which labelled room contains (x,z)? Falls back to the nearest room center. */
export function roomAt(x, z) {
  for (const r of rooms) {
    const b = r.rect;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) return r.name;
  }
  let best = null;
  let bestD = Infinity;
  for (const r of rooms) {
    const b = r.rect;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const d = (x - cx) ** 2 + (z - cz) ** 2;
    if (d < bestD) {
      bestD = d;
      best = r.name;
    }
  }
  return best;
}

/**
 * Push a circle (center x,z, radius r) out of every overlapping AABB so it no
 * longer penetrates any of them. Penetration along the shallowest axis is removed
 * first, which yields natural WALL-SLIDING: motion parallel to a wall is kept,
 * motion into it is cancelled. A few relaxation passes settle corners where two
 * colliders meet. Returns the corrected { x, z }.
 */
export function resolveCollision(x, z, cols, r = BODY_RADIUS) {
  if (!cols || !cols.length) return { x, z };
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      const cx = clamp(x, c.minX, c.maxX);
      const cz = clamp(z, c.minZ, c.maxZ);
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue; // not penetrating
      if (d2 > 1e-12) {
        // outside the box but within r of it: push straight out along the normal.
        const d = Math.sqrt(d2);
        const push = r - d;
        x += (dx / d) * push;
        z += (dz / d) * push;
      } else {
        // center is INSIDE the box: pop out along the least-penetration axis.
        const penL = x - c.minX; // distance to left face
        const penR = c.maxX - x; // distance to right face
        const penD = z - c.minZ; // distance to bottom (−Z) face
        const penU = c.maxZ - z; // distance to top (+Z) face
        const m = Math.min(penL, penR, penD, penU);
        if (m === penL) x = c.minX - r;
        else if (m === penR) x = c.maxX + r;
        else if (m === penD) z = c.minZ - r;
        else z = c.maxZ + r;
      }
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z };
}

// -----------------------------------------------------------------------------
// min-heap (binary heap) keyed by f-score — keeps A* fast on the fine grid.
// -----------------------------------------------------------------------------
class MinHeap {
  constructor() {
    this.idx = [];
    this.f = [];
  }
  get size() {
    return this.idx.length;
  }
  push(index, f) {
    const a = this.idx;
    const s = this.f;
    a.push(index);
    s.push(f);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (s[p] <= s[i]) break;
      [s[p], s[i]] = [s[i], s[p]];
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.idx;
    const s = this.f;
    const top = a[0];
    const last = a.length - 1;
    a[0] = a[last];
    s[0] = s[last];
    a.pop();
    s.pop();
    let i = 0;
    const n = a.length;
    while (true) {
      const l = 2 * i + 1;
      const r = 2 * i + 2;
      let m = i;
      if (l < n && s[l] < s[m]) m = l;
      if (r < n && s[r] < s[m]) m = r;
      if (m === i) break;
      [s[m], s[i]] = [s[i], s[m]];
      [a[m], a[i]] = [a[i], a[m]];
      i = m;
    }
    return top;
  }
}

// -----------------------------------------------------------------------------
// NavGrid — occupancy grid + A* + LOS smoothing + nearest-free search.
// -----------------------------------------------------------------------------
export class NavGrid {
  /**
   * @param {Array} cols      collider AABBs
   * @param {object} bounds   { minX,maxX,minZ,maxZ } interior floor rect
   * @param {object} [opts]   { cellSize=0.1, radius=BODY_RADIUS }
   */
  constructor(cols, bounds, opts = {}) {
    this.colliders = cols || [];
    this.bounds = bounds;
    this.cell = opts.cellSize ?? 0.1;
    this.radius = opts.radius ?? BODY_RADIUS;

    // Obstacles inflated by the body radius => a free cell CENTER guarantees the
    // whole body fits. Bounds are shrunk by the radius for the same reason.
    this.inflated = this.colliders.map((c) => ({
      minX: c.minX - this.radius,
      maxX: c.maxX + this.radius,
      minZ: c.minZ - this.radius,
      maxZ: c.maxZ + this.radius,
    }));
    this.bMinX = bounds.minX + this.radius;
    this.bMaxX = bounds.maxX - this.radius;
    this.bMinZ = bounds.minZ + this.radius;
    this.bMaxZ = bounds.maxZ - this.radius;

    this.originX = bounds.minX;
    this.originZ = bounds.minZ;
    this.cols = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / this.cell));
    this.rows = Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) / this.cell));
    this._buildOccupancy();
  }

  _buildOccupancy() {
    const free = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = this.originX + (c + 0.5) * this.cell;
        const z = this.originZ + (r + 0.5) * this.cell;
        free[r * this.cols + c] = this._pointOpen(x, z) ? 1 : 0;
      }
    }
    this.free = free;
  }

  /** Continuous test: is (x,z) inside the shrunk bounds and clear of every inflated box? */
  _pointOpen(x, z) {
    if (x < this.bMinX || x > this.bMaxX || z < this.bMinZ || z > this.bMaxZ) return false;
    const inf = this.inflated;
    for (let i = 0; i < inf.length; i++) {
      const b = inf[i];
      if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return false;
    }
    return true;
  }

  colOf(x) {
    return clamp(Math.floor((x - this.originX) / this.cell), 0, this.cols - 1);
  }
  rowOf(z) {
    return clamp(Math.floor((z - this.originZ) / this.cell), 0, this.rows - 1);
  }
  cellCenter(c, r) {
    return { x: this.originX + (c + 0.5) * this.cell, z: this.originZ + (r + 0.5) * this.cell };
  }
  isFreeCell(c, r) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return false;
    return this.free[r * this.cols + c] === 1;
  }

  /** World point of the nearest free cell to (x,z) (spiral search). */
  nearestClear(x, z) {
    const c0 = this.colOf(x);
    const r0 = this.rowOf(z);
    if (this.isFreeCell(c0, r0)) return this.cellCenter(c0, r0);
    const maxRing = Math.max(this.cols, this.rows);
    for (let ring = 1; ring <= maxRing; ring++) {
      let best = null;
      let bestD = Infinity;
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue; // ring border only
          const c = c0 + dc;
          const r = r0 + dr;
          if (!this.isFreeCell(c, r)) continue;
          const p = this.cellCenter(c, r);
          const d = (p.x - x) ** 2 + (p.z - z) ** 2;
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
      }
      if (best) return best;
    }
    return { x: clamp(x, this.bMinX, this.bMaxX), z: clamp(z, this.bMinZ, this.bMaxZ) };
  }

  /** True if a body-sized circle can travel the straight segment a→b unobstructed. */
  lineClear(ax, az, bx, bz) {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(dist / (this.cell * 0.5)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!this._pointOpen(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
    }
    return true;
  }

  /** Greedy line-of-sight smoothing: drop intermediate points we can see past. */
  smooth(points) {
    if (points.length <= 2) return points;
    const out = [points[0]];
    let i = 0;
    while (i < points.length - 1) {
      let j = points.length - 1;
      while (j > i + 1 && !this.lineClear(points[i].x, points[i].z, points[j].x, points[j].z)) j--;
      out.push(points[j]);
      i = j;
    }
    return out;
  }

  /**
   * A* from world (sx,sz) to world (gx,gz). Blocked endpoints are snapped to the
   * nearest free cell first. If the goal is unreachable, the path to the reachable
   * cell CLOSEST to the goal is returned (so the body "gets as close as possible").
   * @returns {{ points: {x,z}[], reached: boolean }}
   */
  findPath(sx, sz, gx, gz) {
    let sc = this.colOf(sx);
    let sr = this.rowOf(sz);
    if (!this.isFreeCell(sc, sr)) {
      const p = this.nearestClear(sx, sz);
      sc = this.colOf(p.x);
      sr = this.rowOf(p.z);
    }
    let gc = this.colOf(gx);
    let gr = this.rowOf(gz);
    if (!this.isFreeCell(gc, gr)) {
      const p = this.nearestClear(gx, gz);
      gc = this.colOf(p.x);
      gr = this.rowOf(p.z);
    }

    const cols = this.cols;
    const n = cols * this.rows;
    const start = sr * cols + sc;
    const goal = gr * cols + gc;

    if (start === goal) {
      return { points: [{ x: sx, z: sz }, this.cellCenter(gc, gr)], reached: true };
    }

    const g = new Float64Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const open = new MinHeap();

    const h = (c, r) => {
      const dc = Math.abs(c - gc);
      const dr = Math.abs(r - gr);
      return (dc + dr) + (SQRT2 - 2) * Math.min(dc, dr);
    };

    g[start] = 0;
    open.push(start, h(sc, sr));

    let bestNode = start;
    let bestH = h(sc, sr);
    let reached = false;

    while (open.size) {
      const cur = open.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goal) {
        reached = true;
        break;
      }
      const cc = cur % cols;
      const cr = (cur - cc) / cols;
      const ch = h(cc, cr);
      if (ch < bestH) {
        bestH = ch;
        bestNode = cur;
      }
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dc === 0 && dr === 0) continue;
          const nc = cc + dc;
          const nr = cr + dr;
          if (!this.isFreeCell(nc, nr)) continue;
          if (dc !== 0 && dr !== 0) {
            // no corner cutting: both orthogonal neighbours must be open
            if (!this.isFreeCell(cc + dc, cr) || !this.isFreeCell(cc, cr + dr)) continue;
          }
          const ni = nr * cols + nc;
          if (closed[ni]) continue;
          const step = dc !== 0 && dr !== 0 ? SQRT2 : 1;
          const ng = g[cur] + step;
          if (ng < g[ni]) {
            g[ni] = ng;
            came[ni] = cur;
            open.push(ni, ng + h(nc, nr));
          }
        }
      }
    }

    const endNode = reached ? goal : bestNode;
    // reconstruct
    const cells = [];
    let p = endNode;
    while (p !== -1) {
      const c = p % cols;
      const r = (p - c) / cols;
      cells.push(this.cellCenter(c, r));
      p = came[p];
    }
    cells.reverse();

    // Start exactly at the body (so motion has no initial snap), then the cells.
    const points = [{ x: sx, z: sz }, ...cells];
    return { points: this.smooth(points), reached };
  }
}
