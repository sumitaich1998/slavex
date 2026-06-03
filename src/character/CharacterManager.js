// =============================================================================
// CharacterManager.js  —  holds BOTH selectable bodies and drives them as one.
// =============================================================================
// The manager is the single object the PoseEngine / main.js talk to. It owns:
//   - a CharacterMannequin (always present; the default body + precision guarantee)
//   - a CharacterHuman     (loaded async; may be unusable -> mannequin-only)
//
// It implements the canonical character interface so it is a drop-in for either
// body. setCanonicalRotation() is broadcast to BOTH bodies every frame, so the
// hidden body stays in lock-step and switching is instant and seamless.
//
//   object3D                 THREE.Group containing both bodies' object3D
//   ready                    Promise (resolves after the human load attempt)
//   setCanonicalRotation(name,[x,y,z])   forwards to BOTH bodies
//   update(dt)               updates BOTH; only the active body is visible
//   setActive('mannequin'|'human')       falls back to mannequin if human unusable
//   getActive() / availableBodies() / hasJoint(name)
// =============================================================================

import * as THREE from 'three';
import { CharacterMannequin } from './CharacterMannequin.js';
import { CharacterHuman } from './CharacterHuman.js';

export class CharacterManager {
  /** @param {{mannequin?:object, human?:object, active?:string}} [opts] */
  constructor(opts = {}) {
    this.object3D = new THREE.Group();
    this.object3D.name = 'CharacterManager';

    this.mannequin = new CharacterMannequin(opts.mannequin || {});
    this.human = new CharacterHuman(opts.human || {});

    this.object3D.add(this.mannequin.object3D);
    this.object3D.add(this.human.object3D);

    this._active = opts.active === 'human' ? 'human' : 'mannequin';
    this._applyVisibility();

    // Resolves after the human load ATTEMPT (success or graceful failure).
    this.ready = this.human.ready.then(() => {
      if (this._active === 'human' && !this.human.isUsable()) this._active = 'mannequin';
      this._applyVisibility();
      return this;
    });
  }

  // ---------------------------------------------------------------------------
  /**
   * Broadcast an absolute local rotation (degrees) to BOTH bodies. The mannequin
   * applies it immediately; the human stores it and applies it on update().
   * @param {string} name
   * @param {[number,number,number]} euler
   */
  setCanonicalRotation(name, euler) {
    this.mannequin.setCanonicalRotation(name, euler);
    this.human.setCanonicalRotation(name, euler);
  }

  /** Update BOTH bodies so the inactive one stays ready for instant switching. */
  update(dt) {
    this.mannequin.update(dt);
    this.human.update(dt);
  }

  /**
   * Select the active body. Requesting 'human' while it is unusable keeps the
   * mannequin (and availableBodies() will reflect that).
   * @param {'mannequin'|'human'} which
   * @returns {string} the body actually made active
   */
  setActive(which) {
    if (which === 'human' && this.human.isUsable()) this._active = 'human';
    else this._active = 'mannequin';
    this._applyVisibility();
    return this._active;
  }

  /** @returns {string} */
  getActive() {
    return this._active;
  }

  /** @returns {string[]} ['mannequin'] or ['mannequin','human']. */
  availableBodies() {
    return this.human.isUsable() ? ['mannequin', 'human'] : ['mannequin'];
  }

  /** @returns {boolean} true if EITHER body can pose this joint. */
  hasJoint(name) {
    return this.mannequin.hasJoint(name) || this.human.hasJoint(name);
  }

  _applyVisibility() {
    const showHuman = this._active === 'human' && this.human.isUsable();
    this.mannequin.object3D.visible = !showHuman;
    this.human.object3D.visible = showHuman;
  }

  // --- backward-compat conveniences (the old Character exposed these) --------
  /** @returns {Record<string, THREE.Object3D>} the mannequin's joint nodes. */
  get joints() {
    return this.mannequin.joints;
  }

  /** @returns {THREE.Object3D|undefined} */
  getJoint(name) {
    return this.mannequin.getJoint(name);
  }
}
