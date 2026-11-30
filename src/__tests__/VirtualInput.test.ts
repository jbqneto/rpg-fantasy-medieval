import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '../core/InputManager';

describe('touch virtual input', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function setup() {
    const fakeWindow = new EventTarget();
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('document', new EventTarget());
    const element = new EventTarget() as unknown as HTMLElement;
    const input = new InputManager(element);
    input.setMovementBlocked(false);
    return { fakeWindow, input };
  }

  it('uses the same block state as the keyboard and releases on pause', () => {
    const { input } = setup();
    try {
      expect(input.isBlocking()).toBe(false);
      input.setVirtualBlock(true);
      expect(input.isBlocking()).toBe(true);
      input.setVirtualBlock(false);
      expect(input.isBlocking()).toBe(false);
      input.setVirtualBlock(true);
      input.setMovementBlocked(true);
      expect(input.isBlocking()).toBe(false);
      input.setVirtualBlock(true);
      expect(input.isBlocking()).toBe(false);
    } finally {
      input.dispose();
    }
  });

  it('clears a stuck virtual block and sprint on loss of browser focus', () => {
    const { fakeWindow, input } = setup();
    try {
      input.setVirtualSprint(true);
      input.setVirtualBlock(true);
      input.setVirtualMove(1, 0);
      expect(input.isSprinting()).toBe(true);
      expect(input.isBlocking()).toBe(true);
      fakeWindow.dispatchEvent(new Event('blur'));
      expect(input.isSprinting()).toBe(false);
      expect(input.isBlocking()).toBe(false);
      expect(input.getMoveAxes()).toEqual({ x: 0, z: 0 });
    } finally {
      input.dispose();
    }
  });
});
