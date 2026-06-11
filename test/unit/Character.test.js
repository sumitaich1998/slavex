// =============================================================================
// Character.test.js — the thin compatibility shim re-exports.
// =============================================================================
import { describe, it, expect } from 'vitest';
import * as CharacterModule from '../../src/character/Character.js';
import {
  Character,
  CharacterMannequin,
  CharacterHuman,
  CharacterManager,
} from '../../src/character/Character.js';
import { CharacterMannequin as DirectMannequin } from '../../src/character/CharacterMannequin.js';
import { CharacterHuman as DirectHuman } from '../../src/character/CharacterHuman.js';
import { CharacterManager as DirectManager } from '../../src/character/CharacterManager.js';

describe('Character.js — re-export shim', () => {
  it('exposes exactly the four named exports', () => {
    expect(Object.keys(CharacterModule).sort()).toEqual(
      ['Character', 'CharacterHuman', 'CharacterManager', 'CharacterMannequin'].sort(),
    );
  });

  it('aliases the legacy Character export to the mannequin class', () => {
    expect(Character).toBe(CharacterMannequin);
    expect(Character).toBe(DirectMannequin);
  });

  it('re-exports CharacterMannequin unchanged from its module', () => {
    expect(CharacterMannequin).toBe(DirectMannequin);
  });

  it('re-exports CharacterHuman unchanged from its module', () => {
    expect(CharacterHuman).toBe(DirectHuman);
  });

  it('re-exports CharacterManager unchanged from its module', () => {
    expect(CharacterManager).toBe(DirectManager);
  });

  it('each named export is a constructable class', () => {
    for (const Ctor of [Character, CharacterMannequin, CharacterHuman, CharacterManager]) {
      expect(typeof Ctor).toBe('function');
      expect(typeof Ctor.prototype).toBe('object');
    }
  });
});
