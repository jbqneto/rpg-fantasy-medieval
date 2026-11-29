export const FIXED_TIMESTEP = 1 / 60;
export const MAX_FRAME_DELTA = 0.05;
export const MAX_FIXED_STEPS_PER_FRAME = 4;

export interface FixedLoopHandlers {
  onFixedUpdate: (fixedDt: number) => void;
  onRenderUpdate: (dt: number, alpha: number) => void;
}

/**
 * Deterministic fixed-timestep accumulator decoupled from variable-rate rendering.
 * Prevents physics tunneling or spiral-of-death on frame spikes while providing
 * smooth interpolation alpha for rendering & animation.
 */
export class FixedStepAccumulator {
  private accumulator = 0;

  reset(): void {
    this.accumulator = 0;
  }

  advance(rawDeltaSeconds: number, paused: boolean, handlers: FixedLoopHandlers): number {
    const dt = Math.min(MAX_FRAME_DELTA, Math.max(0.0001, rawDeltaSeconds));
    let steps = 0;

    if (!paused) {
      this.accumulator += dt;
      while (this.accumulator >= FIXED_TIMESTEP && steps < MAX_FIXED_STEPS_PER_FRAME) {
        handlers.onFixedUpdate(FIXED_TIMESTEP);
        this.accumulator -= FIXED_TIMESTEP;
        steps++;
      }
      if (steps === MAX_FIXED_STEPS_PER_FRAME && this.accumulator > FIXED_TIMESTEP) {
        this.accumulator = 0;
      }
    }

    const alpha = paused ? 1 : this.accumulator / FIXED_TIMESTEP;
    handlers.onRenderUpdate(dt, alpha);
    return steps;
  }
}
