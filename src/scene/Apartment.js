// =============================================================================
// Apartment.js  —  the "map". A SIMPLE placeholder room for Phase 0.
// =============================================================================
// Phase 1 (apartment agent) replaces the geometry with a fully furnished space,
// but MUST keep `object3D` (a THREE.Group) and `locations` (named navigation
// targets) as the contract. PoseEngine.moveTo() resolves names via `locations`.
//
//   locations[name] = { x, z, faceDeg }   // world XZ + facing in degrees
//   faceDeg: 0 = facing world +Z, 90 = facing world +X, etc.
// =============================================================================

import * as THREE from 'three';

const ROOM = { halfX: 4, halfZ: 3, height: 2.6, wall: 0.12 };

export class Apartment {
  constructor() {
    this.object3D = new THREE.Group();
    this.object3D.name = 'Apartment';

    this._build();

    // Placeholder coordinates inside the room. Phase 1 will set real ones to
    // match the furniture it places. Keep the KEYS stable — they are the contract.
    this.locations = {
      center: { x: 0, z: 0, faceDeg: 0 },
      livingRoom: { x: -2.0, z: -1.0, faceDeg: 0 },
      couch: { x: -3.0, z: -2.0, faceDeg: 0 },
      coffeeTable: { x: -2.2, z: -0.6, faceDeg: 180 },
      kitchen: { x: 2.6, z: -1.8, faceDeg: 180 },
      fridge: { x: 3.4, z: -2.4, faceDeg: 180 },
      stove: { x: 3.4, z: -1.0, faceDeg: 180 },
      sink: { x: 3.4, z: 0.2, faceDeg: 180 },
      diningTable: { x: 1.4, z: 1.4, faceDeg: 0 },
      bedroom: { x: -2.8, z: 2.0, faceDeg: 90 },
      bed: { x: -3.2, z: 2.2, faceDeg: 90 },
      desk: { x: -3.4, z: 0.4, faceDeg: -90 },
      wardrobe: { x: -3.4, z: 2.4, faceDeg: 90 },
      bathroom: { x: 3.0, z: 2.2, faceDeg: 180 },
      toilet: { x: 3.4, z: 2.5, faceDeg: 180 },
      window: { x: 0, z: -2.8, faceDeg: 0 },
      frontDoor: { x: 0, z: 2.8, faceDeg: 180 },
    };
  }

  _build() {
    const { halfX, halfZ, height, wall } = ROOM;

    // Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(halfX * 2, halfZ * 2),
      new THREE.MeshStandardMaterial({ color: 0x6b6f7a, roughness: 0.95, metalness: 0.0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'Floor';
    this.object3D.add(floor);

    // Subtle grid to read scale/movement.
    const grid = new THREE.GridHelper(Math.max(halfX, halfZ) * 2, 16, 0x404654, 0x2c303b);
    grid.position.y = 0.002;
    this.object3D.add(grid);

    // Walls (thin boxes). Back/left are opaque; front/right are translucent so the
    // default camera can see inside without orbiting.
    const opaque = new THREE.MeshStandardMaterial({ color: 0x8b8f9a, roughness: 1.0 });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x9aa0ad,
      roughness: 1.0,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
    });

    const mkWall = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = false;
      m.receiveShadow = true;
      this.object3D.add(m);
      return m;
    };

    const y = height / 2;
    mkWall(halfX * 2, height, wall, 0, y, -halfZ, opaque); // back (-Z)
    mkWall(halfX * 2, height, wall, 0, y, halfZ, glass); // front (+Z)
    mkWall(wall, height, halfZ * 2, -halfX, y, 0, opaque); // left (-X)
    mkWall(wall, height, halfZ * 2, halfX, y, 0, glass); // right (+X)
  }
}
