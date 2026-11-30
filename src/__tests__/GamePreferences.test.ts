import { afterEach, describe, expect, it, vi } from 'vitest';
import { clampSensitivity, hasSavedQualityPreference, loadGamePreferences, saveGamePreference } from '../config/gamePreferences';

describe('game preferences', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('clamps invalid sensitivity and protects the default configuration', () => {
    expect(clampSensitivity(NaN)).toBe(1);
    expect(clampSensitivity(Infinity)).toBe(1);
    expect(clampSensitivity(-2)).toBe(0.35);
    expect(clampSensitivity(15)).toBe(2.2);
  });

  it('falls back safely when localStorage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    });
    expect(loadGamePreferences()).toEqual({ quality: 'medium', lighting: 'golden', sensitivity: 1 });
    expect(() => saveGamePreference('quality', 'low')).not.toThrow();
  });

  it('applies device default quality only when no valid explicit preference exists', () => {
    const settings = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => settings.get(key) ?? null,
      setItem: (key: string, value: string) => { settings.set(key, value); },
    });
    expect(hasSavedQualityPreference()).toBe(false);
    expect(loadGamePreferences('low').quality).toBe('low');
    expect(loadGamePreferences('high').quality).toBe('high');
    settings.set('eldermere_quality', 'invalid');
    expect(hasSavedQualityPreference()).toBe(false);
    expect(loadGamePreferences('low').quality).toBe('low');
    saveGamePreference('quality', 'medium');
    expect(hasSavedQualityPreference()).toBe(true);
    expect(loadGamePreferences('low').quality).toBe('medium');
    expect(loadGamePreferences('high').quality).toBe('medium');
  });

  it('reads valid settings and ignores unrecognized values', () => {
    const settings = new Map([
      ['eldermere_quality', 'unknown'],
      ['eldermere_lighting', 'dusk'],
      ['eldermere_sensitivity', '10'],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => settings.get(key) ?? null,
      setItem: (key: string, value: string) => { settings.set(key, value); },
    });
    expect(loadGamePreferences()).toEqual({ quality: 'medium', lighting: 'dusk', sensitivity: 2.2 });
    saveGamePreference('quality', 'low');
    expect(loadGamePreferences().quality).toBe('low');
  });
});
