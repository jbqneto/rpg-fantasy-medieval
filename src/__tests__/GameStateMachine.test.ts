import { describe, expect, it, vi } from 'vitest';
import { GameStateMachine } from '../core/GameStateMachine';

describe('GameStateMachine', () => {
  it('starts in loading state and transitions cleanly into playing, paused, and inspecting', () => {
    const sm = new GameStateMachine('loading');
    expect(sm.getState()).toBe('loading');
    expect(sm.isPlaying()).toBe(false);

    // Cannot pause directly from loading
    expect(sm.transition('paused')).toBe(false);
    expect(sm.getState()).toBe('loading');

    // Loading -> Playing
    expect(sm.transition('playing')).toBe(true);
    expect(sm.isPlaying()).toBe(true);

    // Playing -> Paused -> Playing
    expect(sm.transition('paused')).toBe(true);
    expect(sm.isPaused()).toBe(true);
    expect(sm.transition('inspecting')).toBe(false);
    expect(sm.transition('playing')).toBe(true);

    // Playing -> Inspecting -> Playing
    expect(sm.transition('inspecting')).toBe(true);
    expect(sm.isInspecting()).toBe(true);
    expect(sm.transition('playing')).toBe(true);
  });

  it('notifies subscribers on valid transitions and supports unsubscribe', () => {
    const sm = new GameStateMachine('loading');
    const listener = vi.fn();
    const unsubscribe = sm.subscribe(listener);

    sm.transition('playing');
    sm.transition('paused');
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenNthCalledWith(1, { from: 'loading', to: 'playing' });
    expect(listener).toHaveBeenNthCalledWith(2, { from: 'playing', to: 'paused' });

    unsubscribe();
    sm.transition('playing');
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
