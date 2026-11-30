import type { QualityPresetId } from '../config/constants';
import { detectMobileDisplay, type MobileDisplayProbe } from './useIsMobileDisplay';

/**
 * Presentation strategy, not a second renderer: React owns controls/HUD while
 * GameEngine uses the same profile to select a default graphics quality.
 * Object strategies avoid coupling React UI code to Three.js or platform UA.
 */
export interface DisplayStrategy {
  readonly id: 'mobile' | 'desktop';
  readonly defaultQuality: QualityPresetId;
  readonly hudDensity: 'compact' | 'detailed';
  readonly showCompass: boolean;
  readonly showTouchControls: boolean;
  readonly showDesktopDock: boolean;
}

export const MOBILE_DISPLAY_STRATEGY: Readonly<DisplayStrategy> = Object.freeze({
  id: 'mobile',
  defaultQuality: 'low',
  hudDensity: 'compact',
  showCompass: false,
  showTouchControls: true,
  showDesktopDock: false,
});

export const DESKTOP_DISPLAY_STRATEGY: Readonly<DisplayStrategy> = Object.freeze({
  id: 'desktop',
  defaultQuality: 'high',
  hudDensity: 'detailed',
  showCompass: true,
  showTouchControls: false,
  showDesktopDock: true,
});

/**
 * A narrow desktop window must retain keyboard/mouse controls, not render an
 * unusable virtual joystick. Responsive touch layouts require touch capability
 * AND a mobile-size viewport, or an explicitly coarse primary pointer.
 */
export function resolveDisplayStrategy(probe: MobileDisplayProbe): DisplayStrategy {
  const hasTouchInput = probe.coarsePointer || probe.maxTouchPoints > 0;
  return hasTouchInput && detectMobileDisplay(probe)
    ? MOBILE_DISPLAY_STRATEGY
    : DESKTOP_DISPLAY_STRATEGY;
}
