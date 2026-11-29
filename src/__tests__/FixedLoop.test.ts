import { describe, expect, it, vi } from 'vitest';
import {
  FIXED_TIMESTEP,
  FixedStepAccumulator,
  MAX_FIXED_STEPS_PER_FRAME,
} from '../core/GameLoop';

describe('FixedStepAccumulator', () => {
  it('executes deterministic fixed 60Hz steps independent of render rate', () => {
    const loop = new FixedStepAccumulator();
    const onFixedUpdate = vi.fn();
    const onRenderUpdate = vi.fn();

    // Two 8.5ms frames => 17ms => 1 fixed step (16.67ms)
    const steps1 = loop.advance(0.0085, false, { onFixedUpdate, onRenderUpdate });
    const steps2 = loop.advance(0.0085, false, { onFixedUpdate, onRenderUpdate });

    expect(steps1).toBe(0);
    expect(steps2).toBe(1);
    expect(onFixedUpdate).toHaveBeenCalledTimes(1);
    expect(onFixedUpdate).toHaveBeenCalledWith(FIXED_TIMESTEP);
    expect(onRenderUpdate).toHaveBeenCalledTimes(2);
  });

  it('freezes fixed simulation updates while paused', () => {
    const loop = new FixedStepAccumulator();
    const onFixedUpdate = vi.fn();
    const onRenderUpdate = vi.fn();

    const steps = loop.advance(0.05, true, { onFixedUpdate, onRenderUpdate });
    expect(steps).toBe(0);
    expect(onFixedUpdate).not.toHaveBeenCalled();
    expect(onRenderUpdate).toHaveBeenCalledTimes(1);
  });

  it('clamps large frame spikes to prevent spiral-of-death physics catch-up', () => {
    const loop = new FixedStepAccumulator();
    const onFixedUpdate = vi.fn();
    const onRenderUpdate = vi.fn();

    const steps = loop.advance(1.5, false, { onFixedUpdate, onRenderUpdate });
    expect(steps).toBeLessThanOrEqual(MAX_FIXED_STEPS_PER_FRAME);
    expect(steps).toBeGreaterThanOrEqual(1);
  });
});
