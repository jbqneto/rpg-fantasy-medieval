import {
  CAMERA_CONFIG, LIGHTING_PRESETS, QUALITY_PRESETS, STORAGE_KEYS,
  type LightingPresetId, type QualityPresetId,
} from './constants';

function safeRead(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWrite(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode and disabled storage should not prevent playing.
  }
}

export function clampSensitivity(value: number): number {
  if (!Number.isFinite(value)) return CAMERA_CONFIG.DEFAULT_SENSITIVITY;
  return Math.max(CAMERA_CONFIG.MIN_SENSITIVITY,
    Math.min(CAMERA_CONFIG.MAX_SENSITIVITY, value));
}

/** Only an explicit, valid user selection overrides the device strategy. */
export function hasSavedQualityPreference(): boolean {
  const saved = safeRead(STORAGE_KEYS.QUALITY);
  return saved !== null && saved in QUALITY_PRESETS;
}

export function loadGamePreferences(defaultQuality: QualityPresetId = 'medium'): {
  quality: QualityPresetId;
  lighting: LightingPresetId;
  sensitivity: number;
} {
  const quality = safeRead(STORAGE_KEYS.QUALITY);
  const lighting = safeRead(STORAGE_KEYS.LIGHTING);
  const sensitivity = safeRead(STORAGE_KEYS.SENSITIVITY);
  return {
    quality: quality !== null && quality in QUALITY_PRESETS ? quality as QualityPresetId : defaultQuality,
    lighting: lighting !== null && lighting in LIGHTING_PRESETS ? lighting as LightingPresetId : 'golden',
    sensitivity: sensitivity !== null ? clampSensitivity(Number(sensitivity))
      : CAMERA_CONFIG.DEFAULT_SENSITIVITY,
  };
}

export function saveGamePreference(
  key: 'quality' | 'lighting' | 'sensitivity',
  value: string | number,
): void {
  const storageKey = {
    quality: STORAGE_KEYS.QUALITY,
    lighting: STORAGE_KEYS.LIGHTING,
    sensitivity: STORAGE_KEYS.SENSITIVITY,
  }[key];
  safeWrite(storageKey, String(value));
}
