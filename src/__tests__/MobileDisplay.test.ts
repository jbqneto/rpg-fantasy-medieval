import { describe, expect, it } from 'vitest';
import { computeJoystickAxes, detectMobileDisplay } from '../ui/useIsMobileDisplay';

describe('Mobile Display Detection & Virtual Joystick Math', () => {
  it('detects mobile phones, small viewports, and touch landscape displays accurately', () => {
    // Standard desktop display
    expect(
      detectMobileDisplay({ width: 1440, height: 900, coarsePointer: false, maxTouchPoints: 0 }),
    ).toBe(false);

    // Portrait smartphone
    expect(
      detectMobileDisplay({ width: 390, height: 844, coarsePointer: true, maxTouchPoints: 5 }),
    ).toBe(true);

    // Landscape smartphone with coarse pointer
    expect(
      detectMobileDisplay({ width: 932, height: 430, coarsePointer: true, maxTouchPoints: 5 }),
    ).toBe(true);

    // Narrow mobile viewport (e.g. responsive DevTools without coarse pointer)
    expect(
      detectMobileDisplay({ width: 768, height: 1024, coarsePointer: false, maxTouchPoints: 0 }),
    ).toBe(true);
  });

  it('applies radial deadzone, clamps knob radius, and maps upward drag to forward +Z movement', () => {
    // Inside deadzone -> zero movement
    const dead = computeJoystickAxes(2, -2, 44, 0.12);
    expect(dead.moveX).toBe(0);
    expect(dead.moveZ).toBe(0);

    // Full upward drag (-Y on screen) -> +1 forward Z, clamped knob
    const forward = computeJoystickAxes(0, -100, 44, 0.12);
    expect(forward.moveX).toBeCloseTo(0, 5);
    expect(forward.moveZ).toBeCloseTo(1, 5);
    expect(forward.knobY).toBeCloseTo(-44, 5);

    // Diagonal right-upward drag -> unit vector magnitude <= 1
    const diag = computeJoystickAxes(80, -80, 44, 0.12);
    expect(Math.hypot(diag.moveX, diag.moveZ)).toBeCloseTo(1, 5);
    expect(diag.moveX).toBeGreaterThan(0);
    expect(diag.moveZ).toBeGreaterThan(0);
  });
});
