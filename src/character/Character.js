// =============================================================================
// Character.js  —  builds the THREE.Object3D joint hierarchy + placeholder meshes
// from rig.js.
// =============================================================================
// Contract:
//   new Character() -> { object3D, joints, getJoint(name), update(dt) }
//   - object3D : THREE.Group, the root; add this to the scene.
//   - joints   : { [name]: THREE.Object3D } — each joint node holds BOTH its
//                offset (position) AND its rotation. PoseEngine writes rotations
//                directly to joints[name].rotation, so the node that carries the
//                rest offset is the SAME node that carries the pose rotation.
//
// Each bone mesh spans from its joint toward the child along the joint's local
// +Y axis (the bone direction by convention), so the placeholder reads as a
// recognizable humanoid even though it is just capsules/boxes/spheres.
// =============================================================================

import * as THREE from 'three';
import { JOINTS } from './rig.js';

const D2R = Math.PI / 180;

export class Character {
  constructor() {
    this.object3D = new THREE.Group();
    this.object3D.name = 'Character';

    /** @type {Record<string, THREE.Object3D>} */
    this.joints = {};

    // Shared materials — kept plain per Phase 0 spec. A couple of accents help
    // read orientation (head / hands) during verification.
    this._bodyMat = new THREE.MeshStandardMaterial({ color: 0x5b8bd0, roughness: 0.7, metalness: 0.05 });
    this._headMat = new THREE.MeshStandardMaterial({ color: 0xe8b48c, roughness: 0.8, metalness: 0.0 });
    this._handMat = new THREE.MeshStandardMaterial({ color: 0xe8b48c, roughness: 0.8, metalness: 0.0 });

    this._build();
  }

  _build() {
    for (const j of JOINTS) {
      const node = new THREE.Object3D();
      node.name = j.name;
      node.position.fromArray(j.offset);
      node.rotation.set(j.rest[0] * D2R, j.rest[1] * D2R, j.rest[2] * D2R, 'XYZ');

      const parent = j.parent ? this.joints[j.parent] : this.object3D;
      parent.add(node);
      this.joints[j.name] = node;

      const mesh = this._makeBoneMesh(j);
      if (mesh) node.add(mesh);
    }
  }

  _matFor(name) {
    if (name === 'Head') return this._headMat;
    if (name.endsWith('Hand') || /(?:Thumb|Index|Middle|Ring|Pinky)\d$/.test(name)) return this._handMat;
    return this._bodyMat;
  }

  _makeBoneMesh(j) {
    const { type, size } = j.geo;
    let geom;
    let halfY; // how far along +Y to push the mesh center so it spans from the joint

    if (type === 'capsule') {
      const r = size.radius;
      const len = size.length;
      geom = new THREE.CapsuleGeometry(r, len, 6, 12);
      halfY = len / 2 + r;
    } else if (type === 'sphere') {
      const r = size.radius;
      geom = new THREE.SphereGeometry(r, 20, 16);
      halfY = r;
    } else {
      // box: size = [x, y, z]; y is the bone-length axis (local +Y)
      const [sx, sy, sz] = size;
      geom = new THREE.BoxGeometry(sx, sy, sz);
      halfY = sy / 2;
    }

    const mesh = new THREE.Mesh(geom, this._matFor(j.name));
    mesh.position.y = halfY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** @returns {THREE.Object3D|undefined} */
  getJoint(name) {
    return this.joints[name];
  }

  /** Per-frame hook. No-op in Phase 0; Phase 1 adds subtle idle motion. */
  update(_dt) {}
}
