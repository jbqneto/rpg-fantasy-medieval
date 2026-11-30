import { useEffect, useState } from 'react';
import { readMobileDisplayProbe } from './useIsMobileDisplay';
import {
  requiresMobileLandscape, resolveDisplayStrategy, type DisplayStrategy,
} from './displayStrategy';

export interface DisplayViewportState {
  strategy: DisplayStrategy;
  landscapeRequired: boolean;
}

function readDisplayViewport(): DisplayViewportState {
  const probe = readMobileDisplayProbe();
  const strategy = resolveDisplayStrategy(probe);
  return { strategy, landscapeRequired: requiresMobileLandscape(probe, strategy) };
}

/**
 * Updates both the strategy and landscape gate when device orientation changes.
 * Stable strategy instances preserve the WebGL engine on orientation/resize.
 */
export function useDisplayStrategy(): DisplayViewportState {
  const [viewport, setViewport] = useState<DisplayViewportState>(readDisplayViewport);

  useEffect(() => {
    const update = () => {
      const next = readDisplayViewport();
      setViewport((previous) =>
        previous.strategy === next.strategy &&
        previous.landscapeRequired === next.landscapeRequired
          ? previous
          : next
      );
    };
    const pointerQuery = typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)')
      : null;

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    pointerQuery?.addEventListener?.('change', update);
    update();

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      pointerQuery?.removeEventListener?.('change', update);
    };
  }, []);

  return viewport;
}
