// =============================================================================
// PoseEngine.roommock.test.js — the room hint in getStateSummary is best-effort:
// roomAt() returning nothing leaves the field off, a throwing roomAt() never
// breaks the summary. (roomAt is mocked; everything else in nav.js stays real.)
// =============================================================================
import { describe, it, expect, vi } from 'vitest';

const roomMock = vi.hoisted(() => ({ impl: () => 'living' }));
vi.mock('../../src/scene/nav.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, roomAt: (...args) => roomMock.impl(...args) };
});

import { PoseEngine } from '../../src/character/PoseEngine.js';
import { fakeCharacter } from '../helpers/fakes.js';

describe('getStateSummary room hint', () => {
  it('includes the room when roomAt answers', () => {
    roomMock.impl = () => 'kitchen';
    const pe = new PoseEngine(fakeCharacter(), {});
    expect(pe.getStateSummary().room).toBe('kitchen');
  });

  it('omits the room when roomAt returns null', () => {
    roomMock.impl = () => null;
    const pe = new PoseEngine(fakeCharacter(), {});
    expect(pe.getStateSummary().room).toBeUndefined();
  });

  it('omits the room (and survives) when roomAt throws', () => {
    roomMock.impl = () => {
      throw new Error('no map');
    };
    const pe = new PoseEngine(fakeCharacter(), {});
    const sum = pe.getStateSummary();
    expect(sum.room).toBeUndefined();
    expect(sum.posture).toBe('standing');
  });
});
