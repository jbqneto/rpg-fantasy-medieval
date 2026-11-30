import { useEffect, useState } from 'react';
import { readMobileDisplayProbe } from './useIsMobileDisplay';
import { resolveDisplayStrategy, type DisplayStrategy } from './displayStrategy';

/**
 * The strategy changes when the input capability or viewport changes.
 * Stable singleton strategies avoid reinitializing the WebGL canvas on resize.
 */
export function useDisplayStrategy(): DisplayStrategy {
  const [strategy, setStrategy] = useState<DisplayStrategy>(
    () => resolveDisplayStrategy(readMobileDisplayProbe()),
  );

  useEffect(() => {
    const update = () => setStrategy(resolveDisplayStrategy(readMobileDisplayProbe()));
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

  return strategy;
}
