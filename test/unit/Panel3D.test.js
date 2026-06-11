// =============================================================================
// test/unit/Panel3D.test.js — full coverage for src/xr/Panel3D.js
// =============================================================================
// jsdom env (default). test/setup.js stubs the 2D canvas context (measureText
// returns len*6) so the draw + _fit code runs deterministically. three is REAL.
// =============================================================================
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { Panel3D } from '../../src/xr/Panel3D.js';

let warnSpy;
beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Panel3D — constructor', () => {
  it('builds a real THREE.Mesh wired back to the panel via userData', () => {
    const p = new Panel3D({ widthM: 0.26, heightM: 0.34 });
    expect(p.mesh).toBeInstanceOf(THREE.Mesh);
    expect(p.mesh.geometry).toBeInstanceOf(THREE.PlaneGeometry);
    expect(p.mesh.material).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(p.texture).toBeInstanceOf(THREE.CanvasTexture);
    expect(p.mesh.name).toBe('Panel3D');
    expect(p.mesh.renderOrder).toBe(10);
    expect(p.mesh.userData.panel).toBe(p);
    expect(p._buttons).toEqual([]);
    expect(p._hover).toBe(-1);
    expect(p._banner).toBe('');
  });

  it('defaults title to empty and ppm to 2048', () => {
    const p = new Panel3D({ widthM: 1, heightM: 0.5 });
    expect(p.title).toBe('');
    // 1m * 2048 ppm => 2048 ; 0.5m * 2048 => 1024
    expect(p.cw).toBe(2048);
    expect(p.ch).toBe(1024);
    expect(p.canvas.width).toBe(2048);
    expect(p.canvas.height).toBe(1024);
  });

  it('keeps a provided title and honours a custom ppm', () => {
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 100, title: 'commands' });
    expect(p.title).toBe('commands');
    expect(p.cw).toBe(100);
    expect(p.ch).toBe(100);
  });

  it('clamps the canvas size to a minimum of 2px (tiny meters => Math.max(2,…))', () => {
    const p = new Panel3D({ widthM: 0.00001, heightM: 0.00001, ppm: 2048 });
    // 0.00001 * 2048 ≈ 0.02 -> round 0 -> Math.max(2, 0) = 2
    expect(p.cw).toBe(2);
    expect(p.ch).toBe(2);
  });

  it('configures the texture color space / filtering / anisotropy', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    expect(p.texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(p.texture.anisotropy).toBe(8);
    expect(p.texture.minFilter).toBe(THREE.LinearFilter);
    expect(p.mesh.material.transparent).toBe(true);
    expect(p.mesh.material.side).toBe(THREE.DoubleSide);
  });
});

describe('Panel3D — setButtons', () => {
  it('stores a COPY of an array and resets hover, then redraws (returns this)', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p._hover = 3;
    const draw = vi.spyOn(p, 'draw');
    const list = [{ id: 'a', nx: 0, ny: 0, nw: 1, nh: 1, label: 'A' }];
    const ret = p.setButtons(list);
    expect(ret).toBe(p);
    expect(p._buttons).toEqual(list);
    expect(p._buttons).not.toBe(list); // slice() copy
    expect(p._hover).toBe(-1);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('coerces a non-array to an empty list', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p.setButtons(null);
    expect(p._buttons).toEqual([]);
    p.setButtons('nope');
    expect(p._buttons).toEqual([]);
    p.setButtons(undefined);
    expect(p._buttons).toEqual([]);
  });
});

describe('Panel3D — updateButton', () => {
  it('patches a found button in place and redraws', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p.setButtons([{ id: 'speak', nx: 0, ny: 0, nw: 1, nh: 1, label: 'Speak' }]);
    const draw = vi.spyOn(p, 'draw');
    p.updateButton('speak', { label: 'Listening…', color: 'red' });
    expect(p._buttons[0].label).toBe('Listening…');
    expect(p._buttons[0].color).toBe('red');
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('treats a null patch as a no-op assign (still found => redraw)', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p.setButtons([{ id: 'x', nx: 0, ny: 0, nw: 1, nh: 1, label: 'X' }]);
    const draw = vi.spyOn(p, 'draw');
    p.updateButton('x', null);
    expect(p._buttons[0].label).toBe('X');
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the id is not found (no redraw)', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p.setButtons([{ id: 'x', nx: 0, ny: 0, nw: 1, nh: 1, label: 'X' }]);
    const draw = vi.spyOn(p, 'draw');
    p.updateButton('missing', { label: 'Y' });
    expect(p._buttons[0].label).toBe('X');
    expect(draw).not.toHaveBeenCalled();
  });
});

describe('Panel3D — setBanner', () => {
  it('sets a new banner and redraws', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    const draw = vi.spyOn(p, 'draw');
    p.setBanner('hello');
    expect(p._banner).toBe('hello');
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('returns early without redrawing when the banner is unchanged', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p.setBanner('same');
    const draw = vi.spyOn(p, 'draw');
    p.setBanner('same');
    expect(draw).not.toHaveBeenCalled();
  });

  it('coerces null/undefined to an empty string', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p.setBanner('text');
    p.setBanner(null);
    expect(p._banner).toBe('');
    p.setBanner('again');
    p.setBanner(undefined);
    expect(p._banner).toBe('');
  });

  it('stringifies a non-string banner value', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p.setBanner(42);
    expect(p._banner).toBe('42');
  });
});

describe('Panel3D — _indexAtUV / hit-testing', () => {
  // One button filling the TOP-LEFT canvas quadrant (canvas y is top-down; the
  // PlaneGeometry uv has y flipped, so py = (1-uv.y)*ch).
  const mk = () => {
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 100 });
    p.setButtons([{ id: 'tl', nx: 0, ny: 0, nw: 0.5, nh: 0.5, label: 'TL', onSelect: vi.fn() }]);
    return p;
  };

  it('returns -1 for a null uv', () => {
    expect(mk()._indexAtUV(null)).toBe(-1);
    expect(mk()._indexAtUV(undefined)).toBe(-1);
  });

  it('returns the button index when the uv lands inside its rect', () => {
    // uv.y near 1 => py near 0 (top); uv.x small => px small (left)
    expect(mk()._indexAtUV({ x: 0.1, y: 0.9 })).toBe(0);
  });

  it('returns -1 when the uv misses every rect', () => {
    // uv.x large => right side, outside the top-left button
    expect(mk()._indexAtUV({ x: 0.9, y: 0.1 })).toBe(-1);
  });

  it('isOverButton reflects whether a uv hits an interactive button', () => {
    const p = mk();
    expect(p.isOverButton({ x: 0.1, y: 0.9 })).toBe(true);
    expect(p.isOverButton({ x: 0.9, y: 0.1 })).toBe(false);
    expect(p.isOverButton(null)).toBe(false);
  });
});

describe('Panel3D — setHoverByUV / clearHover', () => {
  const mk = () => {
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 100 });
    p.setButtons([{ id: 'tl', nx: 0, ny: 0, nw: 0.5, nh: 0.5, label: 'TL' }]);
    return p;
  };

  it('returns true and redraws when the hovered button changes', () => {
    const p = mk();
    const draw = vi.spyOn(p, 'draw');
    expect(p.setHoverByUV({ x: 0.1, y: 0.9 })).toBe(true);
    expect(p._hover).toBe(0);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('returns false (no redraw) when hover is unchanged', () => {
    const p = mk();
    p.setHoverByUV({ x: 0.1, y: 0.9 }); // now hovering 0
    const draw = vi.spyOn(p, 'draw');
    expect(p.setHoverByUV({ x: 0.15, y: 0.85 })).toBe(false); // still 0
    expect(draw).not.toHaveBeenCalled();
  });

  it('clearHover redraws only when something was hovered', () => {
    const p = mk();
    // nothing hovered yet -> early return, no draw
    let draw = vi.spyOn(p, 'draw');
    p.clearHover();
    expect(draw).not.toHaveBeenCalled();
    draw.mockRestore();
    // now hover, then clear -> redraw
    p.setHoverByUV({ x: 0.1, y: 0.9 });
    draw = vi.spyOn(p, 'draw');
    p.clearHover();
    expect(p._hover).toBe(-1);
    expect(draw).toHaveBeenCalledTimes(1);
  });
});

describe('Panel3D — selectAtUV', () => {
  it('returns false when no button is under the uv', () => {
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 100 });
    p.setButtons([{ id: 'tl', nx: 0, ny: 0, nw: 0.5, nh: 0.5, label: 'TL', onSelect: vi.fn() }]);
    expect(p.selectAtUV({ x: 0.9, y: 0.1 })).toBe(false);
  });

  it('fires the onSelect of the hit button (passing the button) and returns true', () => {
    const onSelect = vi.fn();
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 100 });
    const btn = { id: 'tl', nx: 0, ny: 0, nw: 0.5, nh: 0.5, label: 'TL', onSelect };
    p.setButtons([btn]);
    expect(p.selectAtUV({ x: 0.1, y: 0.9 })).toBe(true);
    expect(onSelect).toHaveBeenCalledWith(btn);
  });

  it('returns false for a hit button that has no onSelect', () => {
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 100 });
    p.setButtons([{ id: 'tl', nx: 0, ny: 0, nw: 0.5, nh: 0.5, label: 'TL' }]);
    expect(p.selectAtUV({ x: 0.1, y: 0.9 })).toBe(false);
  });

  it('swallows an onSelect that throws (warns) and still returns true', () => {
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 100 });
    p.setButtons([
      {
        id: 'tl', nx: 0, ny: 0, nw: 0.5, nh: 0.5, label: 'TL',
        onSelect: () => { throw new Error('boom'); },
      },
    ]);
    expect(p.selectAtUV({ x: 0.1, y: 0.9 })).toBe(true);
    expect(warnSpy).toHaveBeenCalledWith(
      '[Panel3D] button onSelect threw:',
      expect.any(Error)
    );
  });
});

describe('Panel3D — draw / _drawButton (canvas paint paths)', () => {
  it('draws the title block when a title is set', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5, title: 'commands' });
    const fillText = vi.spyOn(p.ctx, 'fillText');
    p.draw();
    expect(fillText).toHaveBeenCalledWith(
      'COMMANDS',
      expect.any(Number),
      expect.any(Number)
    );
  });

  it('skips the title block when there is no title', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    const fillText = vi.spyOn(p.ctx, 'fillText');
    p.draw();
    // no button & no title & no banner => only panel bg painted, no text
    expect(fillText).not.toHaveBeenCalled();
  });

  it('draws the banner block when a banner is set', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p._banner = 'echo';
    const fillText = vi.spyOn(p.ctx, 'fillText');
    p.draw();
    expect(fillText).toHaveBeenCalledWith('echo', expect.any(Number), expect.any(Number));
  });

  it('draws buttons (hovered + non-hovered) with their labels', () => {
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 200 });
    p.setButtons([
      { id: 'a', nx: 0.0, ny: 0.0, nw: 0.4, nh: 0.4, label: 'AAA' },
      { id: 'b', nx: 0.5, ny: 0.5, nw: 0.4, nh: 0.4, label: 'BBB' },
    ]);
    p._hover = 0; // first hovered, second not
    const fillText = vi.spyOn(p.ctx, 'fillText');
    p.draw();
    const labels = fillText.mock.calls.map((c) => c[0]);
    expect(labels).toContain('AAA');
    expect(labels).toContain('BBB');
  });

  it('renders a sub-line, a custom color and a "big" label variant', () => {
    const p = new Panel3D({ widthM: 1, heightM: 1, ppm: 200 });
    p.setButtons([
      { id: 'sub', nx: 0.0, ny: 0.0, nw: 0.4, nh: 0.2, label: 'Speak', sub: 'push to talk' },
      { id: 'col', nx: 0.5, ny: 0.0, nw: 0.4, nh: 0.2, label: 'Exit', color: 'rgba(255,0,0,0.2)' },
      { id: 'big', nx: 0.0, ny: 0.5, nw: 0.2, nh: 0.2, label: 'q', big: true },
    ]);
    const fillText = vi.spyOn(p.ctx, 'fillText');
    p.draw();
    const labels = fillText.mock.calls.map((c) => c[0]);
    expect(labels).toContain('Speak');
    expect(labels).toContain('push to talk'); // sub drawn
    expect(labels).toContain('Exit');
    expect(labels).toContain('q');
  });

  it('marks the texture for upload after every draw (version bump)', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    // three's Texture.needsUpdate is a write-only setter that bumps .version.
    const before = p.texture.version;
    p.draw();
    expect(p.texture.version).toBe(before + 1);
  });
});

describe('Panel3D — _fit (text truncation)', () => {
  it('returns a short string unchanged (fits within maxWidth)', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    // measureText width = len*6; "hi" => 12 <= 100
    expect(p._fit('hi', 100, '20px sans')).toBe('hi');
  });

  it('truncates a long string with an ellipsis to fit', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    const long = 'this is an extremely long label that will not fit';
    const out = p._fit(long, 60, '20px sans'); // 60/6 = ~10 chars budget
    expect(out.endsWith('…')).toBe(true);
    expect(out.length).toBeLessThan(long.length);
  });

  it('handles a null/undefined text as empty', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    expect(p._fit(null, 100, '20px sans')).toBe('');
    expect(p._fit(undefined, 100, '20px sans')).toBe('');
  });

  it('skips the font assignment when no font is supplied', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    p.ctx.font = 'sentinel';
    const out = p._fit('ok', 100); // no font arg => `if (font)` false branch
    expect(out).toBe('ok');
    expect(p.ctx.font).toBe('sentinel'); // unchanged
  });

  it('keeps at least one character before the ellipsis for a too-narrow box', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    // maxWidth smaller than a single glyph (6): the while loop guard t.length>1
    // stops it from emptying the string entirely.
    const out = p._fit('xy', 1, '10px sans');
    expect(out).toBe('x…');
  });
});

describe('Panel3D — dispose', () => {
  it('disposes the geometry, material and texture', () => {
    const p = new Panel3D({ widthM: 0.5, heightM: 0.5 });
    const geo = vi.spyOn(p.mesh.geometry, 'dispose');
    const mat = vi.spyOn(p.mesh.material, 'dispose');
    const tex = vi.spyOn(p.texture, 'dispose');
    p.dispose();
    expect(geo).toHaveBeenCalledTimes(1);
    expect(mat).toHaveBeenCalledTimes(1);
    expect(tex).toHaveBeenCalledTimes(1);
  });
});
