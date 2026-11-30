import { useEffect, useState } from 'react';

export interface MobileDisplayProbe {
  width: number;
  height: number;
  coarsePointer: boolean;
  maxTouchPoints: number;
}

/**
 * Pure detector for mobile displays (phones, small tablets, touch-first viewports,
 * and browser mobile emulation).
 */
export function detectMobileDisplay(probe: MobileDisplayProbe): boolean {
  if (probe.coarsePointer) return true;
  if (probe.width <= 900) return true;
  if (probe.height <= 540 && probe.maxTouchPoints > 0) return true;
  return false;
}

/**
 * Pure virtual joystick offset -> normalized movement axes converter with radial deadzone.
 * Screen +Y is downward, while game forward (+Z axis input) is upward (-Y on screen).
 */
export function computeJoystickAxes(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.12,
): { moveX: number; moveZ: number; knobX: number; knobY: number } {
  const safeMax = Math.max(1, maxRadius);
  const dist = Math.hypot(dx, dy);
  if (dist < 0.0001) {
    return { moveX: 0, moveZ: 0, knobX: 0, knobY: 0 };
  }

  const clampedDist = Math.min(dist, safeMax);
  const nx = dx / dist;
  const ny = dy / dist;
  const knobX = nx * clampedDist;
  const knobY = ny * clampedDist;

  const normMag = clampedDist / safeMax;
  if (normMag < deadzone) {
    return { moveX: 0, moveZ: 0, knobX, knobY };
  }

  const scaled = (normMag - deadzone) / (1 - deadzone);
  return {
    moveX: nx * scaled,
    moveZ: -ny * scaled,
    knobX,
    knobY,
  };
}

export function readMobileDisplayProbe(): MobileDisplayProbe {
  if (typeof window === 'undefined') {
    return { width: 1440, height: 900, coarsePointer: false, maxTouchPoints: 0 };
  }
  const coarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    coarsePointer,
    maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0,
  };
}

function readWindowMobileState(): boolean {
  return detectMobileDisplay(readMobileDisplayProbe());
}

export function useIsMobileDisplay(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => readWindowMobileState());

  useEffect(() => {
    const update = () => setIsMobile(readWindowMobileState());
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    mq?.addEventListener?.('change', update);
    update();

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  return isMobile;
}
