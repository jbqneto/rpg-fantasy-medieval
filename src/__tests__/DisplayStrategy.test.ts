import { describe, expect, it } from 'vitest';
import {
  DESKTOP_DISPLAY_STRATEGY, MOBILE_DISPLAY_STRATEGY,
  requiresMobileLandscape, resolveDisplayStrategy,
} from '../ui/displayStrategy';

describe('responsive display strategy', () => {
  it('blocks mobile portrait gameplay and releases it in landscape', () => {
    const phonePortrait = {
      width: 390, height: 844, coarsePointer: true, maxTouchPoints: 5,
    };
    const phoneLandscape = {
      width: 844, height: 390, coarsePointer: true, maxTouchPoints: 5,
    };
    expect(requiresMobileLandscape(phonePortrait)).toBe(true);
    expect(requiresMobileLandscape(phoneLandscape)).toBe(false);
    expect(resolveDisplayStrategy(phonePortrait)).toBe(MOBILE_DISPLAY_STRATEGY);
    expect(resolveDisplayStrategy(phoneLandscape)).toBe(MOBILE_DISPLAY_STRATEGY);
  });

  it('never locks portrait desktop mouse users, even in narrow windows', () => {
    expect(requiresMobileLandscape({
      width: 400, height: 900, coarsePointer: false, maxTouchPoints: 0,
    })).toBe(false);
    expect(requiresMobileLandscape({
      width: 900, height: 1300, coarsePointer: false, maxTouchPoints: 10,
    }, DESKTOP_DISPLAY_STRATEGY)).toBe(false);
  });

  it('treats a portrait touch-first tablet as mobile landscape-required', () => {
    const tablet = { width: 800, height: 1100, coarsePointer: true, maxTouchPoints: 5 };
    expect(requiresMobileLandscape(tablet)).toBe(true);
    expect(requiresMobileLandscape({ ...tablet, width: 1100, height: 800 })).toBe(false);
  });

  it('uses touch controls and lightweight rendering on phones in portrait and landscape', () => {
    const portrait = resolveDisplayStrategy({
      width: 390, height: 844, coarsePointer: true, maxTouchPoints: 5,
    });
    const landscape = resolveDisplayStrategy({
      width: 932, height: 430, coarsePointer: true, maxTouchPoints: 5,
    });

    expect(portrait).toBe(MOBILE_DISPLAY_STRATEGY);
    expect(landscape).toBe(MOBILE_DISPLAY_STRATEGY);
    expect(portrait).toMatchObject({
      defaultQuality: 'low',
      hudDensity: 'compact',
      showTouchControls: true,
      showDesktopDock: false,
      showCompass: false,
    });
  });

  it('selects full desktop controls and richer default rendering for mouse/keyboard', () => {
    const desktop = resolveDisplayStrategy({
      width: 1920, height: 1080, coarsePointer: false, maxTouchPoints: 0,
    });
    expect(desktop).toBe(DESKTOP_DISPLAY_STRATEGY);
    expect(desktop).toMatchObject({
      defaultQuality: 'high',
      hudDensity: 'detailed',
      showTouchControls: false,
      showDesktopDock: true,
      showCompass: true,
    });
  });

  it('does not put touch buttons on desktop when the browser window is narrow', () => {
    expect(resolveDisplayStrategy({
      width: 768, height: 500, coarsePointer: false, maxTouchPoints: 0,
    })).toBe(DESKTOP_DISPLAY_STRATEGY);
  });

  it('uses a touch-friendly display on hybrid devices when the viewport is compact', () => {
    expect(resolveDisplayStrategy({
      width: 800, height: 650, coarsePointer: false, maxTouchPoints: 10,
    })).toBe(MOBILE_DISPLAY_STRATEGY);
    expect(resolveDisplayStrategy({
      width: 1600, height: 900, coarsePointer: false, maxTouchPoints: 10,
    })).toBe(DESKTOP_DISPLAY_STRATEGY);
  });
});
