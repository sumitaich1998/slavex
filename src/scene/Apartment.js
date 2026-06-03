// =============================================================================
// Apartment.js  —  a fully furnished, modern open-plan apartment.
// =============================================================================
// Phase 1 (apartment agent). Built entirely from Three.js primitives + PBR
// materials (see ./materials.js). Reuses cached geometry/materials and uses
// instancing for repeated props so it stays efficient (~60fps).
//
// LOCKED CONTRACT (other workers depend on this — do not change shape):
//   new Apartment() -> {
//     object3D : THREE.Group  (added to the scene by main.js)
//     locations: { [name]: { x, z, faceDeg } }  // WORLD coords + facing degrees
//   }
//   faceDeg: 0 faces world +Z, 90 faces world +X (matches PoseEngine).
//
// Layout (top-down; +X = right, +Z = toward the default camera / "front"):
//
//      -X  <----------------  0  ---------------->  +X
//   +Z (front, big windows + front door)
//        [ bookshelf ]  [ windows ]      [ windows ][ door ]
//        [        L I V I N G   R O O M        ]  [   D I N I N G   ]
//        ----------------------------------------------------------
//        [   B E D R O O M   ]   [  K I T C H E N ]   [ B A T H ]
//   -Z (back wall: kitchen counters / bed headboard)
//
// Exterior interior bounds: X in [-6, 6], Z in [-4.5, 4.5], ceiling 2.7m.
// =============================================================================

import * as THREE from 'three';
import { MaterialLibrary } from './materials.js';
import { LAYOUT, colliders as NAV_COLLIDERS, walkableBounds as NAV_BOUNDS, doorways as NAV_DOORWAYS, rooms as NAV_ROOMS } from './nav.js';

const DEG = Math.PI / 180;

// A tagged mesh whose world-space BOTTOM sits at/above this height is "overhead"
// (e.g. a doorway lintel or an upper cabinet) and does NOT become a floor-level
// obstacle — so deriving colliders from meshes never accidentally closes a
// doorway you can walk under.
const COLLIDER_OVERHEAD_Y = 2.0;

// Single source of truth for the shell. Walls + furniture + locations all read
// from these so nothing drifts out of alignment. The SAME constants drive the
// collision / navigation model in nav.js (which derives `colliders`, doorways,
// etc. from this exact layout), so the colliders can never disagree with the
// walls you can see.
const L = LAYOUT;

// Re-export the navigation + collision model so consumers can do
// `import { colliders, walkableBounds, doorways } from '.../Apartment.js'`.
// (The data lives in nav.js — pure, three-free — and is derived from `L` above
// plus the furniture footprints measured off the meshes built below.)
export { colliders, walkableBounds, doorways, rooms, navWaypoints, BODY_RADIUS } from './nav.js';

// STANDABLE surfaces — flat tops a body can stand ON. Each maps to the meshes
// tagged `userData.surf` (built below); `_deriveSurfaces` MEASURES the world-space
// top height + XZ footprint off those exact meshes, so the surface data can never
// drift from what is drawn (mirrors how furniture colliders are measured). `face`
// is the facing the body settles to when it stands on the surface.
const STAND_SURFACE_DEFS = {
  tableTop: { face: 0 }, // dining table
  coffeeTableTop: { face: 0 },
  islandTop: { face: 0 }, // kitchen island
  counterTop: { face: 180 }, // kitchen back-wall counter (face into the room)
  deskTop: { face: 90 }, // bedroom desk
  bedTop: { face: 0 }, // stand on the bed (mattress)
  couchTop: { face: -90 }, // stand on the sofa seat
  stoolTop: { face: 180 }, // kitchen-island bar stool
};

// Live, import-able snapshot of the occupiable surfaces of the LAST-constructed
// apartment ({ name, kind, topHeight, x, z, faceDeg, footprint:{w,d} }). It is
// (re)assigned by the constructor once the meshes have been measured, so
// `import { surfaces } from '.../Apartment.js'` sees real numbers. Also exposed
// on the instance as `apartment.surfaces` (the canonical handle main.js uses).
export let surfaces = [];

export class Apartment {
  constructor() {
    this.object3D = new THREE.Group();
    this.object3D.name = 'Apartment';

    this.lib = new MaterialLibrary();

    // Navigation + collision model. Walls + bounds + doorways + rooms come from
    // the shared LAYOUT (nav.js builds them from the SAME constants that draw the
    // shell, so wall colliders can never drift from the visible walls). Furniture
    // colliders are DERIVED FROM THE ACTUAL MESHES after the build (see
    // `_deriveColliders`), so every solid you can see is solid to the body and
    // nothing is missed. `this.colliders` is the authoritative set the PoseEngine
    // and tools read. Until the build runs we expose the static nav set so the
    // contract (`apartment.colliders`) is always populated.
    this.colliders = NAV_COLLIDERS;
    this.walkableBounds = NAV_BOUNDS;
    this.doorways = NAV_DOORWAYS;
    this.rooms = NAV_ROOMS;

    this._build();

    // Replace the collider set with one whose furniture footprints are measured
    // off the meshes just built (walls stay LAYOUT-derived so doorway gaps and the
    // solid perimeter are preserved exactly). Falls back to the static set on any
    // error so the apartment is never left without collision.
    try {
      this.colliders = this._deriveColliders();
    } catch (err) {
      console.warn('[Apartment] collider derivation failed; using static nav set', err);
      this.colliders = NAV_COLLIDERS;
    }

    // Real navigation targets that match the furniture placed below. Every entry
    // is `{ x, z, faceDeg, kind?, seatHeight?, lieHeight? }` in WORLD meters.
    //   kind: 'stand' (default) = a floor spot to walk to and face something;
    //         'sit'             = sit ON this seat (pelvis goes to seatHeight);
    //         'lie'             = lie ON this surface (body laid flat at lieHeight).
    //   seatHeight / lieHeight = the furniture surface's world-Y top (measured
    //   from the meshes built below). The PoseEngine owns the body placement: on
    //   arrival at a 'sit'/'lie' anchor it lowers/lays the body so it actually
    //   rests on the furniture instead of floating. x/z = where the pelvis (sit)
    //   or body root (lie) ends up; faceDeg = which way the settled body faces.
    this.locations = {
      // --- standing nav spots (kind defaults to 'stand') --------------------
      center: { x: 0.0, z: 0.0, faceDeg: 0 },
      livingRoom: { x: -2.4, z: 0.9, faceDeg: 0 },
      couch: { x: -1.5, z: 2.4, faceDeg: 90 },
      coffeeTable: { x: -2.6, z: 1.5, faceDeg: 0 },
      kitchen: { x: 1.0, z: -3.3, faceDeg: 180 },
      fridge: { x: -0.55, z: -3.3, faceDeg: 180 },
      stove: { x: 0.7, z: -3.3, faceDeg: 180 },
      sink: { x: 2.2, z: -3.3, faceDeg: 180 },
      diningTable: { x: 1.9, z: 0.95, faceDeg: 180 },
      bedroom: { x: -2.1, z: -1.5, faceDeg: 218 },
      bed: { x: -3.5, z: -1.8, faceDeg: 180 },
      desk: { x: -2.2, z: -3.3, faceDeg: 90 },
      wardrobe: { x: -4.8, z: -2.0, faceDeg: -90 },
      bathroom: { x: 4.5, z: -2.5, faceDeg: 180 },
      toilet: { x: 4.0, z: -3.3, faceDeg: 180 },
      window: { x: 5.0, z: 1.5, faceDeg: 90 },
      frontDoor: { x: 4.9, z: 3.5, faceDeg: 0 },

      // --- SIT anchors (sit ON the furniture; seatHeight = seat-top world Y) ---
      // Sofa: seat cushions top out at 0.51 (base 0.22+0.14, cushion 0.42+0.09);
      // backrest is on the +X side so the seated body faces -X (toward the TV).
      couchSeat: { x: -0.4, z: 2.4, faceDeg: -90, kind: 'sit', seatHeight: 0.5 },
      // Dining chair (+X side of the table): seat top 0.49, faces -X to the table.
      diningChair: { x: 2.8, z: -0.5, faceDeg: -90, kind: 'sit', seatHeight: 0.49 },
      // Bedroom desk chair (tucked under the desk): seat top 0.49, faces +X to it.
      deskChair: { x: -1.55, z: -3.4, faceDeg: 90, kind: 'sit', seatHeight: 0.49 },
      // Toilet (bowl/seat against the back wall): seat top ~0.5, faces +Z (out).
      toiletSeat: { x: 4.0, z: -4.0, faceDeg: 0, kind: 'sit', seatHeight: 0.45 },
      // Kitchen-island bar stool: seat top 0.69, faces -Z toward the counter.
      stool: { x: 0.5, z: -1.55, faceDeg: 180, kind: 'sit', seatHeight: 0.66 },

      // --- LIE anchor (lie ON the bed; lieHeight = mattress-top world Y) -------
      // Mattress top = 0.67 (center 0.56 + half of 0.22). Body root settles near
      // the foot of the mattress and lays out toward -Z so the head reaches the
      // pillows (z≈-4.0); faceDeg 0 keeps the long axis along the bed (Z).
      bedLie: { x: -3.5, z: -2.5, faceDeg: 0, kind: 'lie', lieHeight: 0.67 },
    };

    // Occupiable surfaces (stand / sit / lie), with their MEASURED top heights +
    // footprints. STAND tops are measured off the `surf`-tagged meshes; SIT/LIE
    // are surfaced from the interaction anchors above (so a single uniform list
    // tells the brain everything it can stand-on / sit-on / lie-on). Exposed on
    // the instance + via the module-level `surfaces` export.
    try {
      this.surfaces = this._buildSurfaces();
    } catch (err) {
      console.warn('[Apartment] surface derivation failed', err);
      this.surfaces = [];
    }
    surfaces = this.surfaces;
  }

  // ---------------------------------------------------------------------------
  // low-level helpers
  // ---------------------------------------------------------------------------
  _group(name) {
    const g = new THREE.Group();
    g.name = name;
    this.object3D.add(g);
    return g;
  }

  /** Add a box mesh in WORLD coords. opts: {cast, recv, ry, col, surf} */
  _box(parent, x, y, z, w, h, d, mat, opts = {}) {
    const m = new THREE.Mesh(this.lib.box(w, h, d), mat);
    m.position.set(x, y, z);
    if (opts.ry) m.rotation.y = opts.ry;
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.recv !== false;
    if (opts.col) m.userData.col = opts.col;
    if (opts.surf) m.userData.surf = opts.surf;
    parent.add(m);
    return m;
  }

  _rbox(parent, x, y, z, w, h, d, mat, r = 0.04, opts = {}) {
    const m = new THREE.Mesh(this.lib.roundedBox(w, h, d, r), mat);
    m.position.set(x, y, z);
    if (opts.ry) m.rotation.y = opts.ry;
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.recv !== false;
    if (opts.col) m.userData.col = opts.col;
    if (opts.surf) m.userData.surf = opts.surf;
    parent.add(m);
    return m;
  }

  _cyl(parent, x, y, z, rt, rb, h, mat, opts = {}) {
    const m = new THREE.Mesh(this.lib.cyl(rt, rb, h, opts.seg || 24), mat);
    m.position.set(x, y, z);
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.rx) m.rotation.x = opts.rx;
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.recv !== false;
    if (opts.col) m.userData.col = opts.col;
    if (opts.surf) m.userData.surf = opts.surf;
    parent.add(m);
    return m;
  }

  // ---------------------------------------------------------------------------
  // build
  // ---------------------------------------------------------------------------
  _build() {
    this._buildFloor();
    this._buildShell();
    this._buildLiving();
    this._buildKitchen();
    this._buildDining();
    this._buildBedroom();
    this._buildBathroom();
  }

  /**
   * Build the collision set from the live scene: LAYOUT-derived WALLS (kept from
   * nav.js so the solid perimeter + doorway gaps are exact) plus FURNITURE
   * footprints computed as the world-space XZ AABB of every mesh/group tagged with
   * `userData.col`. Meshes whose footprint exists only ABOVE head height
   * (lintels, upper cabinets) are skipped so they can't close a walkway. Meshes
   * sharing a `col` name merge into one piece footprint.
   * @returns {Array<{minX,maxX,minZ,maxZ,type,name}>}
   */
  _deriveColliders() {
    this.object3D.updateMatrixWorld(true);
    const walls = NAV_COLLIDERS.filter((c) => c.type === 'wall');

    const groups = new Map(); // col name -> accumulating XZ AABB
    const box = new THREE.Box3();
    this.object3D.traverse((o) => {
      const name = o.userData && o.userData.col;
      if (!name) return;
      box.setFromObject(o);
      if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.x)) return;
      if (box.min.y >= COLLIDER_OVERHEAD_Y) return; // overhead-only: not a floor obstacle
      let g = groups.get(name);
      if (!g) {
        g = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
        groups.set(name, g);
      }
      g.minX = Math.min(g.minX, box.min.x);
      g.maxX = Math.max(g.maxX, box.max.x);
      g.minZ = Math.min(g.minZ, box.min.z);
      g.maxZ = Math.max(g.maxZ, box.max.z);
    });

    const furniture = [];
    for (const [name, g] of groups) {
      furniture.push({ minX: g.minX, maxX: g.maxX, minZ: g.minZ, maxZ: g.maxZ, type: 'furniture', name });
    }
    return [...walls, ...furniture];
  }

  /**
   * The full set of occupiable surfaces: the MEASURED standable tops + the SIT
   * and LIE interaction anchors (re-expressed in the uniform surface schema).
   * @returns {Array<{name,kind:'stand'|'sit'|'lie',topHeight,x,z,faceDeg,footprint:{w,d}}>}
   */
  _buildSurfaces() {
    const r2 = (n) => Math.round(n * 1000) / 1000;
    const out = this._deriveSurfaces(); // measured STAND tops

    // SIT / LIE anchors -> uniform surface entries (topHeight = seat/mattress top).
    for (const name of Object.keys(this.locations)) {
      const l = this.locations[name];
      if (!l) continue;
      if (l.kind === 'sit' && typeof l.seatHeight === 'number') {
        out.push({ name, kind: 'sit', topHeight: r2(l.seatHeight), x: r2(l.x), z: r2(l.z), faceDeg: l.faceDeg ?? 0, footprint: { w: 0.45, d: 0.45 } });
      } else if (l.kind === 'lie' && typeof l.lieHeight === 'number') {
        out.push({ name, kind: 'lie', topHeight: r2(l.lieHeight), x: r2(l.x), z: r2(l.z), faceDeg: l.faceDeg ?? 0, footprint: { w: 1.6, d: 2.0 } });
      }
    }
    return out;
  }

  /**
   * MEASURE every standable surface off its `userData.surf`-tagged mesh(es): the
   * world-space top (max Y) + the XZ footprint (center + size). Meshes sharing a
   * `surf` name merge into one surface. This reads the SAME meshes that draw the
   * tops, so a stand surface's height/footprint can never disagree with the scene.
   * @returns {Array<{name,kind:'stand',topHeight,x,z,faceDeg,footprint:{w,d}}>}
   */
  _deriveSurfaces() {
    this.object3D.updateMatrixWorld(true);
    const groups = new Map();
    const box = new THREE.Box3();
    this.object3D.traverse((o) => {
      const name = o.userData && o.userData.surf;
      if (!name) return;
      box.setFromObject(o);
      if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.y)) return;
      let g = groups.get(name);
      if (!g) {
        g = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, maxY: -Infinity };
        groups.set(name, g);
      }
      g.minX = Math.min(g.minX, box.min.x);
      g.maxX = Math.max(g.maxX, box.max.x);
      g.minZ = Math.min(g.minZ, box.min.z);
      g.maxZ = Math.max(g.maxZ, box.max.z);
      g.maxY = Math.max(g.maxY, box.max.y);
    });

    const r2 = (n) => Math.round(n * 1000) / 1000;
    const out = [];
    for (const [name, g] of groups) {
      const def = STAND_SURFACE_DEFS[name] || { face: 0 };
      out.push({
        name,
        kind: 'stand',
        topHeight: r2(g.maxY),
        x: r2((g.minX + g.maxX) / 2),
        z: r2((g.minZ + g.maxZ) / 2),
        faceDeg: def.face,
        footprint: { w: r2(g.maxX - g.minX), d: r2(g.maxZ - g.minZ) },
      });
    }
    return out;
  }

  // -- floor (wood everywhere, tile overlay in kitchen + bath) ----------------
  _buildFloor() {
    const g = this._group('Floor');
    const w = L.maxX - L.minX;
    const d = L.maxZ - L.minZ;

    const floor = new THREE.Mesh(this.lib.plane(w, d), this.lib.woodFloor());
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    floor.castShadow = false;
    g.add(floor);

    // Kitchen tile zone.
    const kt = new THREE.Mesh(this.lib.plane(L.bathDivX - L.bedDivX, 2.55), this.lib.tileFloor('kit', 7));
    kt.rotation.x = -Math.PI / 2;
    kt.position.set((L.bedDivX + L.bathDivX) / 2, 0.004, -3.22);
    kt.receiveShadow = true;
    g.add(kt);

    // Bathroom tile zone.
    const bt = new THREE.Mesh(this.lib.plane(L.maxX - L.bathDivX - 0.06, L.bathDivZ - L.minZ - 0.06), this.lib.tileFloor('bath', 5, 0xdfe6ea));
    bt.rotation.x = -Math.PI / 2;
    bt.position.set((L.bathDivX + L.maxX) / 2, 0.004, (L.minZ + L.bathDivZ) / 2);
    bt.receiveShadow = true;
    g.add(bt);

    // Ceiling — unlit-ish bright surface so the room never feels gloomy up top.
    const ceil = new THREE.Mesh(this.lib.plane(w, d), this.lib.paint(0xf4f5f7, 1.0));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = L.ceil;
    ceil.receiveShadow = true;
    ceil.castShadow = false;
    g.add(ceil);
  }

  // -- shell: exterior walls (with windows + door) + interior dividers --------
  _buildShell() {
    const g = this._group('Shell');
    const wall = this.lib.paint(0xe9e7e1, 0.95);
    const accentWall = this.lib.paint(0x4a5a6a, 0.92); // living-room feature wall (left)

    // ---- exterior walls with openings --------------------------------------
    // Left wall (NS at x=minX): TV feature wall + 2 windows (living + bedroom).
    this._fillWall(g, 'NS', L.minX, L.minZ - 0.06, L.maxZ + 0.06, L.ceil, L.t, [
      { min: 3.0, max: 4.2, y0: 0.7, y1: 2.2 }, // living window
      { min: -4.15, max: -3.2, y0: 1.15, y1: 2.1 }, // bedroom window
    ], wall);

    // Right wall (NS at x=maxX): big sun windows over living + dining.
    this._fillWall(g, 'NS', L.maxX, L.minZ - 0.06, L.maxZ + 0.06, L.ceil, L.t, [
      { min: -1.3, max: 1.1, y0: 0.45, y1: 2.35 }, // hero window (living)
      { min: 1.7, max: 3.9, y0: 0.45, y1: 2.35 }, // hero window (dining)
    ], wall);

    // Back wall (EW at z=minZ): window above the kitchen sink.
    this._fillWall(g, 'EW', L.minZ, L.minX - 0.06, L.maxX + 0.06, L.ceil, L.t, [
      { min: 1.6, max: 2.8, y0: 1.35, y1: 2.15 }, // kitchen window
    ], wall);

    // Front wall (EW at z=maxZ): windows + the front door.
    this._fillWall(g, 'EW', L.maxZ, L.minX - 0.06, L.maxX + 0.06, L.ceil, L.t, [
      { min: -3.4, max: -1.4, y0: 0.5, y1: 2.3 }, // living window
      { min: 1.2, max: 3.2, y0: 0.5, y1: 2.3 }, // dining window
      { min: 4.4, max: 5.4, y0: 0.0, y1: 2.12 }, // front door opening
    ], wall);

    // Left feature wall behind the TV (decorative panel on the inner face).
    this._box(g, L.minX + L.t / 2 + 0.02, 1.35, 2.4, 0.04, 2.5, 2.6, accentWall, { cast: false });

    // ---- window dressing (glass + frame + bright sky behind) ---------------
    this._addWindow(g, 'NS', L.minX, 3.0, 4.2, 0.7, 2.2);
    this._addWindow(g, 'NS', L.minX, -4.15, -3.2, 1.15, 2.1);
    this._addWindow(g, 'NS', L.maxX, -1.3, 1.1, 0.45, 2.35);
    this._addWindow(g, 'NS', L.maxX, 1.7, 3.9, 0.45, 2.35);
    this._addWindow(g, 'EW', L.minZ, 1.6, 2.8, 1.35, 2.15);
    this._addWindow(g, 'EW', L.maxZ, -3.4, -1.4, 0.5, 2.3);
    this._addWindow(g, 'EW', L.maxZ, 1.2, 3.2, 0.5, 2.3);

    // ---- front door slab + casing ------------------------------------------
    this._addDoor(g, 4.4, 5.4, 2.12);

    // ---- interior dividers (with walk-through doorways) ---------------------
    // Bedroom: vertical divider (solid) + front wall with a doorway.
    this._fillWall(g, 'NS', L.bedDivX, L.minZ, L.bedDivZ, L.ceil, L.t, [], wall);
    this._fillWall(g, 'EW', L.bedDivZ, L.minX, L.bedDivX, L.ceil, L.t, [
      { min: -2.45, max: -1.6, y0: 0.0, y1: 2.05 }, // bedroom doorway
    ], wall);
    this._doorCasing(g, 'EW', L.bedDivZ, -2.45, -1.6, 2.05);

    // Bathroom: vertical divider (solid) + front wall with a doorway.
    this._fillWall(g, 'NS', L.bathDivX, L.minZ, L.bathDivZ, L.ceil, L.t, [], wall);
    this._fillWall(g, 'EW', L.bathDivZ, L.bathDivX, L.maxX, L.ceil, L.t, [
      { min: 4.2, max: 5.0, y0: 0.0, y1: 2.05 }, // bathroom doorway
    ], wall);
    this._doorCasing(g, 'EW', L.bathDivZ, 4.2, 5.0, 2.05);

    // ---- baseboards along the main perimeter inner faces -------------------
    const base = this.lib.paint(0xf6f6f4, 0.85);
    const bh = 0.1;
    this._box(g, 0, bh / 2, L.minZ + L.t / 2 + 0.015, (L.maxX - L.minX) - 0.1, bh, 0.03, base, { cast: false });
    this._box(g, L.minX + L.t / 2 + 0.015, bh / 2, 0, 0.03, bh, (L.maxZ - L.minZ) - 0.1, base, { cast: false });
    this._box(g, L.maxX - L.t / 2 - 0.015, bh / 2, 0, 0.03, bh, (L.maxZ - L.minZ) - 0.1, base, { cast: false });

    // ---- wall art on the solid living-room front wall ----------------------
    this._addArt(g, 'EW', L.maxZ, -0.6, 1.5, 1.0, 0.7, 2);
    this._addArt(g, 'EW', L.maxZ, -4.6, 1.5, 0.8, 1.1, 1);
  }

  /**
   * Fill a wall rectangle with box segments, leaving holes for `openings`.
   * o: 'NS' (runs along Z at x=line) | 'EW' (runs along X at z=line).
   * openings: [{min,max,y0,y1}] in the span axis + height.
   */
  _fillWall(parent, o, line, sMin, sMax, top, t, openings, mat) {
    const segs = [];
    const sorted = (openings || []).slice().sort((a, b) => a.min - b.min);
    let cursor = sMin;
    for (const op of sorted) {
      if (op.min > cursor) segs.push({ s0: cursor, s1: op.min, y0: 0, y1: top });
      if (op.y0 > 0) segs.push({ s0: op.min, s1: op.max, y0: 0, y1: op.y0 });
      if (op.y1 < top) segs.push({ s0: op.min, s1: op.max, y0: op.y1, y1: top });
      cursor = Math.max(cursor, op.max);
    }
    if (cursor < sMax) segs.push({ s0: cursor, s1: sMax, y0: 0, y1: top });

    for (const sg of segs) {
      const len = sg.s1 - sg.s0;
      const h = sg.y1 - sg.y0;
      if (len <= 1e-4 || h <= 1e-4) continue;
      const sc = (sg.s0 + sg.s1) / 2;
      const yc = (sg.y0 + sg.y1) / 2;
      let m;
      if (o === 'NS') m = this._box(parent, line, yc, sc, t, h, len, mat, { cast: false });
      else m = this._box(parent, sc, yc, line, len, h, t, mat, { cast: false });
      m.name = 'wall';
    }
  }

  _addWindow(parent, o, line, min, max, y0, y1) {
    const inward = -Math.sign(line);
    const innerOff = L.t / 2 - 0.012;
    const cx = (min + max) / 2;
    const cy = (y0 + y1) / 2;
    const w = max - min;
    const h = y1 - y0;

    const sky = new THREE.Mesh(this.lib.plane(w + 0.5, h + 0.5), this.lib.sky());
    const glass = new THREE.Mesh(this.lib.plane(w - 0.03, h - 0.03), this.lib.glass());
    sky.castShadow = sky.receiveShadow = false;
    glass.castShadow = glass.receiveShadow = false;

    if (o === 'NS') {
      const ry = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
      sky.rotation.y = ry;
      glass.rotation.y = ry;
      sky.position.set(line - inward * 0.22, cy, cx);
      glass.position.set(line + inward * innerOff, cy, cx);
    } else {
      const ry = inward > 0 ? 0 : Math.PI;
      sky.rotation.y = ry;
      glass.rotation.y = ry;
      sky.position.set(cx, cy, line - inward * 0.22);
      glass.position.set(cx, cy, line + inward * innerOff);
    }
    parent.add(sky, glass);

    // Frame + a single mullion, flush to the inner face.
    const frame = this.lib.paint(0xf2f1ec, 0.6);
    const fp = L.t / 2 - 0.005;
    const bar = 0.06;
    if (o === 'NS') {
      const x = line + inward * fp;
      this._box(parent, x, y1, cx, bar, bar, w, frame, { cast: false });
      this._box(parent, x, y0, cx, bar, bar, w, frame, { cast: false });
      this._box(parent, x, cy, min, bar, h, bar, frame, { cast: false });
      this._box(parent, x, cy, max, bar, h, bar, frame, { cast: false });
      this._box(parent, x, cy, cx, 0.04, h, 0.04, frame, { cast: false });
    } else {
      const z = line + inward * fp;
      this._box(parent, cx, y1, z, w, bar, bar, frame, { cast: false });
      this._box(parent, cx, y0, z, w, bar, bar, frame, { cast: false });
      this._box(parent, min, cy, z, bar, h, bar, frame, { cast: false });
      this._box(parent, max, cy, z, bar, h, bar, frame, { cast: false });
      this._box(parent, cx, cy, z, 0.04, h, 0.04, frame, { cast: false });
    }
  }

  _addDoor(parent, min, max, top) {
    const cx = (min + max) / 2;
    const inward = -Math.sign(L.maxZ); // front wall: interior is -Z
    const woodMat = this.lib.wood(0x6f4a32, 0.5);
    const z = L.maxZ + inward * (L.t / 2 - 0.02);
    // slab
    this._box(parent, cx, top / 2, z, max - min - 0.12, top - 0.04, 0.05, woodMat, { cast: false });
    // handle
    this._cyl(parent, max - 0.25, 1.05, z + inward * 0.04, 0.02, 0.02, 0.12, this.lib.chrome(), { rx: Math.PI / 2, cast: false });
    this._doorCasing(parent, 'EW', L.maxZ, min, max, top);
  }

  _doorCasing(parent, o, line, min, max, top) {
    const trim = this.lib.paint(0xf4f3ee, 0.7);
    const b = 0.08;
    if (o === 'EW') {
      this._box(parent, (min + max) / 2, top + b / 2, line, max - min + 2 * b, b, L.t + 0.02, trim, { cast: false });
      this._box(parent, min, top / 2, line, b, top, L.t + 0.02, trim, { cast: false });
      this._box(parent, max, top / 2, line, b, top, L.t + 0.02, trim, { cast: false });
    } else {
      this._box(parent, line, top + b / 2, (min + max) / 2, L.t + 0.02, b, max - min + 2 * b, trim, { cast: false });
      this._box(parent, line, top / 2, min, L.t + 0.02, top, b, trim, { cast: false });
      this._box(parent, line, top / 2, max, L.t + 0.02, top, b, trim, { cast: false });
    }
  }

  _addArt(parent, o, line, center, cy, w, h, seed) {
    const inward = -Math.sign(line);
    const fp = L.t / 2 - 0.004;
    const frameMat = this.lib.wood(0x2c2c30, 0.5);
    const canvasMat = this.lib.artwork(seed);
    if (o === 'EW') {
      const z = line + inward * fp;
      this._box(parent, center, cy, z, w + 0.08, h + 0.08, 0.04, frameMat, { cast: false });
      const art = new THREE.Mesh(this.lib.plane(w, h), canvasMat);
      art.position.set(center, cy, z + inward * 0.025);
      art.rotation.y = inward > 0 ? 0 : Math.PI;
      parent.add(art);
    } else {
      const x = line + inward * fp;
      this._box(parent, x, cy, center, 0.04, h + 0.08, w + 0.08, frameMat, { cast: false });
      const art = new THREE.Mesh(this.lib.plane(w, h), canvasMat);
      art.position.set(x + inward * 0.025, cy, center);
      art.rotation.y = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
      parent.add(art);
    }
  }

  /** Co-located accent light (lamps know where they are; lights live with them). */
  _accentLight(parent, x, y, z, color, intensity, distance) {
    const p = new THREE.PointLight(color, intensity, distance, 2.0);
    p.position.set(x, y, z);
    p.castShadow = false;
    parent.add(p);
    return p;
  }

  // -- living room ------------------------------------------------------------
  _buildLiving() {
    const g = this._group('Living');
    const lib = this.lib;

    // Area rug.
    const rug = new THREE.Mesh(lib.plane(3.6, 3.0), lib.rug('#b0463a', '#e7dcc4'));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-2.4, 0.006, 2.4);
    rug.receiveShadow = true;
    g.add(rug);

    // Sofa (faces -X toward the TV wall): base, back, arms, cushions.
    const fab = lib.fabric(0x6b7785);
    const cx = -0.55;
    const cz = 2.4;
    this._rbox(g, cx, 0.22, cz, 0.95, 0.28, 2.5, fab, 0.06, { col: 'sofa' }); // base
    this._rbox(g, cx + 0.42, 0.62, cz, 0.16, 0.62, 2.5, fab, 0.06, { col: 'sofa' }); // backrest (+X side)
    this._rbox(g, cx - 0.42, 0.5, cz + 1.2, 0.95, 0.5, 0.16, fab, 0.06, { col: 'sofa' }); // arm
    this._rbox(g, cx - 0.42, 0.5, cz - 1.2, 0.95, 0.5, 0.16, fab, 0.06, { col: 'sofa' }); // arm
    // seat + back cushions (seat cushions carry the standable-surface tag)
    const cu = lib.fabric(0x7d8a98);
    for (let i = -1; i <= 1; i++) {
      this._rbox(g, cx - 0.05, 0.42, cz + i * 0.78, 0.7, 0.18, 0.72, cu, 0.06, { surf: 'couchTop' });
      this._rbox(g, cx + 0.3, 0.66, cz + i * 0.78, 0.12, 0.42, 0.72, lib.fabric(0x8995a2), 0.06);
    }
    // throw pillows
    this._rbox(g, cx - 0.1, 0.6, cz + 0.95, 0.1, 0.34, 0.34, lib.fabric(0xc97b4a), 0.05, { ry: 0.3 });
    this._rbox(g, cx - 0.1, 0.6, cz - 0.95, 0.1, 0.34, 0.34, lib.fabric(0xb0463a), 0.05, { ry: -0.2 });

    // Coffee table (wood top + legs).
    const woodT = lib.wood(0x7a5436, 0.4);
    this._rbox(g, -2.6, 0.42, 2.4, 1.0, 0.06, 0.6, woodT, 0.02, { col: 'coffeeTable', surf: 'coffeeTableTop' });
    for (const sx of [-0.42, 0.42]) {
      for (const sz of [-0.24, 0.24]) this._box(g, -2.6 + sx, 0.21, 2.4 + sz, 0.06, 0.42, 0.06, woodT, { col: 'coffeeTable' });
    }
    // decor on the coffee table.
    this._cyl(g, -2.85, 0.5, 2.4, 0.05, 0.06, 0.1, lib.ceramic(0xd9d2c4));
    this._stackBooks(g, -2.35, 0.45, 2.5);

    // TV media console against the feature wall (x=minX).
    const consoleMat = lib.wood(0x33373d, 0.4);
    this._rbox(g, -5.7, 0.26, 2.4, 0.42, 0.42, 2.2, consoleMat, 0.02, { col: 'tvConsole' });
    // TV (frame + emissive screen).
    this._box(g, -5.86, 1.5, 2.4, 0.06, 0.92, 1.62, lib.wood(0x111317, 0.4), { cast: false });
    const screen = new THREE.Mesh(lib.plane(1.5, 0.82), lib.emissive(0x3a5f8a, 1.2));
    screen.rotation.y = Math.PI / 2;
    screen.position.set(-5.82, 1.5, 2.4);
    g.add(screen);
    // soundbar
    this._box(g, -5.78, 0.52, 2.4, 0.1, 0.06, 1.0, lib.wood(0x202327, 0.5));

    // Floor lamp (base, pole, emissive shade) + accent light.
    this._cyl(g, -5.4, 0.03, 3.85, 0.18, 0.2, 0.06, lib.metal(0x2a2d31, 0.4, 0.8));
    this._cyl(g, -5.4, 0.8, 3.85, 0.02, 0.02, 1.55, lib.metal(0x3a3d42, 0.4, 0.8));
    this._cyl(g, -5.4, 1.62, 3.85, 0.16, 0.2, 0.28, lib.emissive(0xffe6b0, 2.4));
    this._accentLight(g, -5.4, 1.6, 3.85, 0xffd9a0, 6, 5);

    // Tall bookshelf on the front wall (left of windows).
    this._buildBookshelf(g, -4.4, 4.18, 1.5, 2.0, 'bookshelf');

    // Plants (free-standing on the floor -> real obstacles).
    this._buildPlant(g, -5.55, 0.7, 0.55, 0, 'plantLiving');
    this._buildPlant(g, 0.25, 3.95, 0.5, 0, 'plantCorner');

    // Floor cushion / pouf accent.
    this._cyl(g, -3.4, 0.2, 3.2, 0.3, 0.3, 0.4, lib.fabric(0xc98f5a), { seg: 20 });
  }

  _stackBooks(parent, x, y, z) {
    const lib = this.lib;
    const cols = [0x8a4f3d, 0x35506b, 0x6b7d4a];
    for (let i = 0; i < 3; i++) {
      this._box(parent, x, y + 0.025 + i * 0.05, z, 0.34, 0.05, 0.24, lib.wood(cols[i], 0.7), { ry: i * 0.06 });
    }
  }

  _buildBookshelf(parent, x, z, width, height, col) {
    const lib = this.lib;
    const frame = lib.wood(0x5a4233, 0.5);
    const depth = 0.32;
    const inward = -1; // front wall -> interior is -Z
    const zc = z + inward * (depth / 2);
    // outer case (side + base panels carry the collider footprint)
    this._box(parent, x, height / 2, zc, width, 0.05, depth, frame, { cast: false });
    this._box(parent, x, 0.02, zc, width, 0.04, depth, frame, { col });
    this._box(parent, x - width / 2, height / 2, zc, 0.05, height, depth, frame, { col });
    this._box(parent, x + width / 2, height / 2, zc, 0.05, height, depth, frame, { col });
    // shelves
    const shelves = 4;
    for (let i = 1; i < shelves; i++) {
      const sy = (height / shelves) * i;
      this._box(parent, x, sy, zc, width - 0.1, 0.03, depth - 0.04, frame);
    }
    // back panel
    this._box(parent, x, height / 2, z + inward * 0.02, width, height, 0.02, lib.paint(0x6f5640, 0.9), { cast: false });
    // instanced books across the shelves
    this._fillShelfBooks(parent, x, zc, width, height, shelves, depth);
    // a couple of props
    this._buildPlant(parent, x + width / 2 - 0.25, zc, 0.18, (height / shelves) * (shelves - 1) + 0.02);
  }

  _fillShelfBooks(parent, x, zc, width, height, shelves, depth) {
    const lib = this.lib;
    const colors = [0x8a4f3d, 0x35506b, 0x6b7d4a, 0xbcae6a, 0xcf7d4a, 0x9bb4c4, 0xe7dcc4, 0x4a5a6a];
    const perShelf = 10;
    const count = (shelves - 1) * perShelf;
    const geo = lib.box(0.06, 0.22, 0.2);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.0 });
    const im = new THREE.InstancedMesh(geo, mat, count);
    im.castShadow = true;
    im.receiveShadow = true;
    const mtx = new THREE.Matrix4();
    const col = new THREE.Color();
    const r = (s) => {
      let v = s;
      return () => {
        v = (v * 1103515245 + 12345) & 0x7fffffff;
        return v / 0x7fffffff;
      };
    };
    const rnd = r(42);
    let i = 0;
    for (let s = 1; s < shelves; s++) {
      const sy = (height / shelves) * s + 0.13;
      let bx = x - width / 2 + 0.12;
      for (let k = 0; k < perShelf; k++) {
        const hgt = 0.16 + rnd() * 0.08;
        const th = 0.05 + rnd() * 0.04;
        const lean = k === perShelf - 1 ? 0.25 : 0;
        mtx.makeRotationZ(lean);
        mtx.setPosition(bx + th / 2, sy - 0.11 + hgt / 2, zc + (rnd() - 0.5) * 0.06);
        // bake scale by composing (recreate with scale)
        const m2 = new THREE.Matrix4().makeScale(th / 0.06, hgt / 0.22, 1);
        mtx.multiply(m2);
        im.setMatrixAt(i, mtx);
        col.setHex(colors[(rnd() * colors.length) | 0]);
        im.setColorAt(i, col);
        bx += th + 0.012;
        i++;
        if (i >= count) break;
      }
      if (i >= count) break;
    }
    im.count = i;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    parent.add(im);
  }

  _buildPlant(parent, x, z, scale = 0.5, baseY = 0, col) {
    const lib = this.lib;
    const potH = 0.34 * scale * 2;
    this._cyl(parent, x, baseY + potH / 2, z, 0.16 * scale * 1.6, 0.12 * scale * 1.6, potH, lib.ceramic(0xcabfa8, 0.5), { col });
    // soil
    this._cyl(parent, x, baseY + potH - 0.01, z, 0.15 * scale * 1.6, 0.15 * scale * 1.6, 0.03, lib.paint(0x2a2018, 1.0), { col });
    // foliage: a few stylized leaf blades
    const leaf = lib.leaf(0x3f7d3a);
    const blades = 7;
    for (let i = 0; i < blades; i++) {
      const a = (i / blades) * Math.PI * 2;
      const lx = x + Math.cos(a) * 0.06 * scale * 2;
      const lz = z + Math.sin(a) * 0.06 * scale * 2;
      const leafMesh = new THREE.Mesh(lib.plane(0.12 * scale * 2, 0.5 * scale * 2), leaf);
      leafMesh.position.set(lx, baseY + potH + 0.24 * scale * 2, lz);
      leafMesh.rotation.set(0.5 * Math.cos(a), a, 0.4 * Math.sin(a));
      leafMesh.castShadow = true;
      parent.add(leafMesh);
    }
    const top = new THREE.Mesh(lib.sphere(0.18 * scale * 2, 12), lib.leaf(0x4c8a44));
    top.position.set(x, baseY + potH + 0.34 * scale * 2, z);
    top.scale.y = 0.7;
    top.castShadow = true;
    parent.add(top);
  }

  // -- kitchen ----------------------------------------------------------------
  _buildKitchen() {
    const g = this._group('Kitchen');
    const lib = this.lib;
    const cabinet = lib.wood(0x33414d, 0.45);
    const counterMat = lib.counter();
    const backZ = L.minZ + L.t / 2; // inner face of back wall
    const cDepth = 0.62;
    const cFront = backZ + cDepth; // z of counter front edge
    const cCenterZ = backZ + cDepth / 2;
    const counterY = 0.9;

    const runMinX = L.bedDivX + 0.1;
    const runMaxX = L.bathDivX - 0.1;

    // base cabinets run (one box) + counter slab on top (the slab is standable).
    this._box(g, (runMinX + runMaxX) / 2, 0.45, cCenterZ, runMaxX - runMinX, 0.86, cDepth, cabinet, { col: 'kitchenCounter' });
    this._box(g, (runMinX + runMaxX) / 2, counterY + 0.02, cCenterZ, runMaxX - runMinX + 0.04, 0.05, cDepth + 0.04, counterMat, { col: 'kitchenCounter', surf: 'counterTop' });
    // toe kick
    this._box(g, (runMinX + runMaxX) / 2, 0.04, cFront - 0.05, runMaxX - runMinX, 0.08, 0.05, lib.paint(0x22282e, 0.9), { cast: false });

    // cabinet door seams + handles (instanced-ish via a few boxes).
    const handle = lib.chrome();
    for (let dx = runMinX + 0.45; dx < runMaxX - 0.2; dx += 0.62) {
      this._box(g, dx, 0.45, cFront - 0.005, 0.02, 0.7, 0.02, lib.paint(0x2a343d, 0.6), { cast: false });
      this._cyl(g, dx + 0.31, 0.62, cFront + 0.01, 0.012, 0.012, 0.16, handle, { rx: Math.PI / 2 });
    }

    // Backsplash tile band.
    const bsTile = lib.tileFloor('bs', 4, 0xeef1f3);
    const bs = new THREE.Mesh(lib.plane(runMaxX - runMinX, 0.55), bsTile);
    bs.position.set((runMinX + runMaxX) / 2, 1.2, backZ + 0.015);
    g.add(bs);

    // Upper cabinets.
    this._box(g, 1.6, 1.78, backZ + 0.18, 2.0, 0.66, 0.34, cabinet);
    this._box(g, 1.6, 1.78, backZ + 0.355, 2.0, 0.62, 0.02, lib.paint(0x2a343d, 0.6), { cast: false });

    // Fridge (tall, stainless) at the left end.
    const steel = lib.metal(0xc5c9ce, 0.3, 0.85);
    this._rbox(g, -0.55, 0.93, cCenterZ + 0.02, 0.74, 1.84, 0.66, steel, 0.03, { col: 'kitchenCounter' });
    this._box(g, -0.55, 1.45, cFront - 0.02, 0.02, 0.02, 0.4, lib.chrome()); // top handle
    this._box(g, -0.55, 0.7, cFront - 0.02, 0.02, 0.02, 0.4, lib.chrome()); // bottom handle
    this._box(g, -0.55, 1.0, cFront - 0.005, 0.7, 0.02, 0.02, lib.paint(0x9aa0a6, 0.4), { cast: false }); // divider seam

    // Stove / oven with cooktop.
    const black = lib.paint(0x1a1c20, 0.4);
    this._box(g, 0.7, 0.45, cCenterZ, 0.74, 0.86, cDepth - 0.02, black, { col: 'kitchenCounter' });
    this._box(g, 0.7, counterY + 0.01, cCenterZ, 0.74, 0.04, cDepth - 0.02, lib.paint(0x111317, 0.3)); // cooktop glass
    for (const [bx, bz] of [[-0.16, -0.13], [0.16, -0.13], [-0.16, 0.13], [0.16, 0.13]]) {
      this._cyl(g, 0.7 + bx, counterY + 0.035, cCenterZ + bz, 0.08, 0.08, 0.01, lib.paint(0x2a2c30, 0.5));
    }
    this._box(g, 0.7, 0.62, cFront - 0.01, 0.5, 0.06, 0.02, lib.chrome()); // oven handle

    // Range hood over the stove.
    this._box(g, 0.7, 1.95, backZ + 0.2, 0.8, 0.18, 0.4, steel);
    this._box(g, 0.7, 1.6, backZ + 0.12, 0.5, 0.5, 0.24, steel);
    this._accentLight(g, 0.7, 1.4, cCenterZ, 0xfff2d6, 3, 2.6); // cooktop light

    // Sink (basin + faucet) cut into the counter.
    this._box(g, 2.2, counterY - 0.06, cCenterZ, 0.5, 0.16, 0.36, lib.metal(0xb9bec4, 0.25, 0.9));
    this._cyl(g, 2.2, counterY + 0.16, cCenterZ - 0.12, 0.018, 0.018, 0.32, lib.chrome());
    this._cyl(g, 2.2, counterY + 0.3, cCenterZ - 0.07, 0.018, 0.018, 0.12, lib.chrome(), { rx: Math.PI / 2.4 });

    // under-cabinet light strip.
    this._accentLight(g, 2.0, 1.42, cCenterZ + 0.1, 0xfff0d0, 2.6, 2.4);

    // Island with stools (faces +Z toward the living/dining side).
    const islX = 1.0;
    const islZ = -2.4;
    this._box(g, islX, 0.45, islZ, 1.9, 0.86, 0.85, cabinet, { col: 'kitchenIsland' });
    this._box(g, islX, 0.92, islZ, 1.96, 0.06, 0.95, counterMat, { col: 'kitchenIsland', surf: 'islandTop' });
    // waterfall overhang for stools on +Z side
    this._box(g, islX, 0.62, islZ + 0.5, 1.6, 0.4, 0.08, lib.paint(0x2a343d, 0.6), { cast: false });
    // Tag ONE stool's seat as the standable `stoolTop` surface (a single stool,
    // not the merged pair) so "stand on the stool" targets one seat.
    for (const sx of [-0.5, 0.5]) this._buildStool(g, islX + sx, islZ + 0.78, 'kitchenIsland', sx < 0 ? 'stoolTop' : null);
    // fruit bowl on the island
    this._cyl(g, islX - 0.4, 0.98, islZ, 0.16, 0.1, 0.1, lib.ceramic(0xe8e2d6));
    for (const [ax, az] of [[-0.05, 0], [0.05, 0.03], [0, -0.05]]) {
      const fr = new THREE.Mesh(lib.sphere(0.05, 10), lib.std('fruit', { color: 0xcf5436, roughness: 0.6 }));
      fr.position.set(islX - 0.4 + ax, 1.05, islZ + az);
      fr.castShadow = true;
      g.add(fr);
    }
  }

  _buildStool(parent, x, z, col, surf = null) {
    const lib = this.lib;
    this._cyl(parent, x, 0.66, z, 0.17, 0.17, 0.06, lib.wood(0x7a5436, 0.45), { col, surf });
    this._cyl(parent, x, 0.34, z, 0.03, 0.04, 0.6, lib.metal(0x2a2d31, 0.4, 0.8), { col });
    this._cyl(parent, x, 0.04, z, 0.18, 0.18, 0.03, lib.metal(0x2a2d31, 0.4, 0.8), { col });
  }

  // -- dining -----------------------------------------------------------------
  _buildDining() {
    const g = this._group('Dining');
    const lib = this.lib;
    const tx = 1.9;
    const tz = -0.5;
    const woodT = lib.wood(0x8a5e3b, 0.4);

    // table top + legs (the top is standable)
    this._rbox(g, tx, 0.74, tz, 1.5, 0.06, 0.9, woodT, 0.02, { col: 'diningTable', surf: 'tableTop' });
    for (const sx of [-0.65, 0.65]) {
      for (const sz of [-0.36, 0.36]) this._box(g, tx + sx, 0.37, tz + sz, 0.08, 0.74, 0.08, woodT, { col: 'diningTable' });
    }
    // chairs (each its own tight footprint)
    this._buildChair(g, tx, tz + 0.72, 0, 'diningChairN'); // +Z side, faces -Z (180)
    this._buildChair(g, tx, tz - 0.72, Math.PI, 'diningChairS'); // -Z side, faces +Z
    this._buildChair(g, tx - 0.95, tz, Math.PI / 2, 'diningChairW'); // -X side
    this._buildChair(g, tx + 0.95, tz, -Math.PI / 2, 'diningChairE'); // +X side

    // centerpiece
    this._cyl(g, tx, 0.82, tz, 0.06, 0.05, 0.16, lib.ceramic(0xb7c2c8, 0.3));
    this._buildPlant(g, tx, tz, 0.16, 0.86);

    // Pendant lights above the table (emissive + accent light).
    for (const px of [tx - 0.45, tx + 0.45]) {
      this._box(g, px, 2.35, tz, 0.01, 0.7, 0.01, lib.metal(0x202327, 0.5, 0.7)); // cord
      const shade = new THREE.Mesh(lib.cyl(0.0, 0.16, 0.2, 20), lib.emissive(0xffdfa6, 2.6));
      shade.position.set(px, 1.95, tz);
      g.add(shade);
    }
    this._accentLight(g, tx, 1.85, tz, 0xffd9a0, 8, 5);
  }

  _buildChair(parent, x, z, ry, col) {
    const lib = this.lib;
    const mat = lib.wood(0x6f4a30, 0.45);
    const seatMat = lib.fabric(0xb9a98c);
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    if (col) c.userData.col = col;
    // seat
    const seat = new THREE.Mesh(this.lib.roundedBox(0.44, 0.06, 0.44, 0.03), seatMat);
    seat.position.y = 0.46;
    seat.castShadow = seat.receiveShadow = true;
    c.add(seat);
    // backrest
    const back = new THREE.Mesh(this.lib.roundedBox(0.44, 0.5, 0.06, 0.03), mat);
    back.position.set(0, 0.72, -0.19);
    back.castShadow = true;
    c.add(back);
    // legs
    for (const sx of [-0.18, 0.18]) {
      for (const sz of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(this.lib.box(0.05, 0.46, 0.05), mat);
        leg.position.set(sx, 0.23, sz);
        leg.castShadow = true;
        c.add(leg);
      }
    }
    parent.add(c);
  }

  // -- bedroom ----------------------------------------------------------------
  _buildBedroom() {
    const g = this._group('Bedroom');
    const lib = this.lib;
    const backZ = L.minZ + L.t / 2;

    // Bed (headboard against back wall; person lies along Z).
    const bx = -3.5;
    const frameMat = lib.wood(0x5a4636, 0.5);
    // headboard
    this._rbox(g, bx, 0.65, backZ + 0.08, 1.74, 1.1, 0.12, lib.fabric(0x55606b), 0.04, { cast: false, col: 'bed' });
    // base
    this._box(g, bx, 0.28, -3.35, 1.7, 0.3, 2.1, frameMat, { col: 'bed' });
    // mattress (standable top)
    this._rbox(g, bx, 0.56, -3.3, 1.62, 0.22, 1.96, lib.fabric(0xf2efe8), 0.06, { col: 'bed', surf: 'bedTop' });
    // duvet
    this._rbox(g, bx, 0.66, -3.05, 1.66, 0.14, 1.5, lib.fabric(0xb6c2cf), 0.08);
    // folded blanket at the foot
    this._rbox(g, bx, 0.66, -2.45, 1.66, 0.1, 0.5, lib.fabric(0x8895a2), 0.05);
    // pillows
    for (const px of [-0.4, 0.4]) this._rbox(g, bx + px, 0.7, -4.0, 0.7, 0.16, 0.42, lib.fabric(0xffffff), 0.08);

    // Nightstands + lamps (accent lights).
    for (const [nx, side] of [[-4.55, -1], [-2.45, 1]]) {
      this._rbox(g, nx, 0.27, -4.0, 0.45, 0.5, 0.42, frameMat, 0.02, { col: side < 0 ? 'nightstandL' : 'nightstandR' });
      this._box(g, nx, 0.42, -3.82, 0.4, 0.04, 0.3, lib.paint(0x4a3a2c, 0.6), { cast: false }); // drawer face
      // lamp
      this._cyl(g, nx, 0.62, -4.0, 0.05, 0.07, 0.22, lib.ceramic(0xcdbfa6));
      const shade = new THREE.Mesh(lib.cyl(0.1, 0.13, 0.16, 18), lib.emissive(0xffe6b8, 2.0));
      shade.position.set(nx, 0.82, -4.0);
      g.add(shade);
      this._accentLight(g, nx, 0.85, -4.0, 0xffdca8, 2.4, 2.4);
    }

    // Wardrobe against the left wall.
    const wbMat = lib.wood(0x6a5240, 0.45);
    this._box(g, L.minX + 0.36, 1.05, -2.0, 0.6, 2.1, 1.6, wbMat, { col: 'wardrobe' });
    this._box(g, L.minX + 0.67, 1.05, -1.6, 0.02, 2.0, 0.74, lib.paint(0x4a3a2c, 0.5), { cast: false });
    this._box(g, L.minX + 0.67, 1.05, -2.4, 0.02, 2.0, 0.74, lib.paint(0x4a3a2c, 0.5), { cast: false });
    for (const wz of [-1.78, -2.22]) this._cyl(g, L.minX + 0.68, 1.05, wz, 0.012, 0.012, 0.18, lib.chrome());

    // Desk + chair against the bedroom divider (x = bedDivX).
    const deskMat = lib.wood(0x8a6240, 0.4);
    const dx = L.bedDivX - 0.34;
    this._box(g, dx, 0.73, -3.4, 0.55, 0.04, 1.2, deskMat, { col: 'desk', surf: 'deskTop' }); // top (standable)
    this._box(g, dx, 0.37, -2.85, 0.5, 0.72, 0.05, deskMat, { col: 'desk' }); // leg panel
    this._box(g, dx, 0.37, -3.95, 0.5, 0.72, 0.05, deskMat, { col: 'desk' });
    // desk lamp + laptop
    this._cyl(g, dx - 0.1, 0.78, -3.7, 0.06, 0.08, 0.04, lib.metal(0x2a2d31, 0.4, 0.8));
    this._box(g, dx, 0.78, -3.2, 0.34, 0.02, 0.24, lib.metal(0x2a2d31, 0.4, 0.8)); // laptop base
    const lid = new THREE.Mesh(lib.box(0.34, 0.22, 0.02), lib.emissive(0x6a86a8, 0.8));
    lid.position.set(dx, 0.9, -3.08);
    lid.rotation.x = -0.35;
    g.add(lid);
    this._buildChair(g, dx - 0.11, -3.4, -Math.PI / 2, 'deskChair'); // tucked under the desk

    // small rug
    const rug = new THREE.Mesh(lib.plane(1.8, 1.3), lib.rug('#3b566b', '#cdc1a8'));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-3.3, 0.006, -2.0);
    rug.receiveShadow = true;
    g.add(rug);

    // wall art above the headboard
    this._addArt(g, 'EW', L.minZ, -3.5, 1.9, 1.0, 0.5, 1);
  }

  // -- bathroom ---------------------------------------------------------------
  _buildBathroom() {
    const g = this._group('Bathroom');
    const lib = this.lib;
    const backZ = L.minZ + L.t / 2;
    const rightX = L.maxX - L.t / 2;
    const cer = lib.ceramic();

    // Toilet (tank + bowl + lid) against the back wall, faces +Z.
    this._box(g, 4.0, 0.55, backZ + 0.12, 0.42, 0.5, 0.18, cer, { col: 'toilet' }); // tank
    this._cyl(g, 4.0, 0.28, backZ + 0.38, 0.2, 0.22, 0.42, cer, { col: 'toilet' }); // bowl
    this._cyl(g, 4.0, 0.5, backZ + 0.4, 0.22, 0.22, 0.04, cer, { col: 'toilet' }); // seat
    this._box(g, 4.0, 0.1, backZ + 0.4, 0.36, 0.2, 0.36, cer, { cast: false, col: 'toilet' }); // base

    // Vanity on the right wall, faces -X. Cabinet + stone top + vessel sink + mirror.
    const vz = -2.4;
    const vCab = lib.wood(0x3a4750, 0.45);
    this._box(g, rightX - 0.27, 0.42, vz, 0.5, 0.84, 1.0, vCab, { col: 'vanity' });
    this._box(g, rightX - 0.27, 0.86, vz, 0.54, 0.05, 1.04, lib.counter(), { col: 'vanity' });
    this._cyl(g, rightX - 0.27, 0.94, vz, 0.16, 0.14, 0.1, cer); // vessel basin
    this._cyl(g, rightX - 0.45, 1.0, vz, 0.015, 0.015, 0.16, lib.chrome());
    this._cyl(g, rightX - 0.45, 1.08, vz - 0.04, 0.015, 0.015, 0.1, lib.chrome(), { rx: -Math.PI / 2.5 });
    // mirror (metallic -> reflects the environment map => reads like a real mirror)
    const mirror = new THREE.Mesh(lib.box(0.04, 0.8, 0.7), lib.std('mirror', { color: 0xffffff, roughness: 0.02, metalness: 1.0 }));
    mirror.position.set(rightX - 0.03, 1.5, vz);
    g.add(mirror);
    this._box(g, rightX - 0.03, 1.96, vz, 0.06, 0.06, 0.7, lib.emissive(0xfff0d8, 1.6)); // vanity light bar
    this._accentLight(g, rightX - 0.4, 1.85, vz, 0xfff0d8, 2.5, 2.4);

    // Shower in the back-right corner (tray + glass screen + fixtures).
    const shX = 5.4;
    const shZ = -3.95;
    this._box(g, shX, 0.04, shZ, 1.05, 0.08, 1.0, lib.std('tray', { color: 0xeef1f3, roughness: 0.3 }), { col: 'shower' }); // tray
    // glass screen (front + side)
    const sg1 = new THREE.Mesh(lib.plane(1.05, 2.0), lib.glass(0xcfe0ec, 0.16));
    sg1.position.set(shX, 1.0, shZ + 0.5);
    g.add(sg1);
    const sg2 = new THREE.Mesh(lib.plane(1.0, 2.0), lib.glass(0xcfe0ec, 0.16));
    sg2.rotation.y = Math.PI / 2;
    sg2.position.set(shX - 0.52, 1.0, shZ);
    g.add(sg2);
    // shower head + control
    this._cyl(g, shX + 0.3, 2.0, backZ + 0.1, 0.02, 0.02, 0.2, lib.chrome(), { rx: Math.PI / 2 });
    this._cyl(g, shX + 0.35, 2.05, shZ - 0.45, 0.08, 0.08, 0.03, lib.chrome(), { rx: Math.PI / 2 });

    // towel + bath mat for warmth
    this._box(g, 4.0, 1.2, backZ + 0.04, 0.5, 0.4, 0.04, lib.fabric(0xd8e0e6), { cast: false });
    const mat = new THREE.Mesh(lib.plane(0.9, 0.6), lib.rug('#6b8f9c', '#e7eef1'));
    mat.rotation.x = -Math.PI / 2;
    mat.position.set(4.5, 0.012, -2.5);
    mat.receiveShadow = true;
    g.add(mat);
  }
}
