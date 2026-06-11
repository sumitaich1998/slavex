// @vitest-environment node
// =============================================================================
// test/unit/InputManager.node.test.js — DOM-less (Node) behaviour.
// =============================================================================
// With no `document` (and no `window`), Voice reports unsupported and the
// in-headset text-entry overlay can't be built — _ensureTextEntry short-circuits
// on `typeof document === 'undefined'`, so the getter is null and open/close
// become safe no-ops. Commands still flow because _emit needs no DOM.
import { InputManager } from '../../src/input/InputManager.js';

describe('InputManager (Node, no DOM)', () => {
  it('voice is unsupported when there is no window', () => {
    expect(new InputManager({}).voiceSupported).toBe(false);
  });

  it('textEntryElement is null and open/close are no-ops', () => {
    const im = new InputManager({});
    expect(im.textEntryElement).toBeNull();
    expect(() => im.openTextEntry()).not.toThrow();
    expect(() => im.closeTextEntry()).not.toThrow();
    expect(im.textEntryElement).toBeNull();
  });

  it('still emits commands from non-DOM sources', () => {
    const onCommand = vi.fn();
    const im = new InputManager({ onCommand });
    im.submitCommand('jump');
    im.submitText('wave');
    expect(onCommand).toHaveBeenNthCalledWith(1, 'jump', { source: 'controller' });
    expect(onCommand).toHaveBeenNthCalledWith(2, 'wave', { source: 'text' });
  });
});
