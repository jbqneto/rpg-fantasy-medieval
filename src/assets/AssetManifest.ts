import { QUATERNIUS_STARTER_MANIFEST } from './QuaterniusStarterManifest';
export type AssetCategory =
  | 'character'
  | 'animation'
  | 'building'
  | 'vegetation'
  | 'prop'
  | 'dungeon'
  | 'enemy';

export interface AssetManifestEntry {
  id: string;
  label: string;
  category: AssetCategory;
  url: string;
  sourcePack: string;
  sourceUrl: string;
  license: string;
  normalizeScale: number;
  rotationOffsetY?: number;
  castShadow: boolean;
  receiveShadow: boolean;
  requiredForMilestone1: boolean;
}

/**
 * Centralized manifest of external licensed GLB/glTF 3D assets.
 * Drop downloaded & glTF-Transform optimized models into public/assets/ and list
 * their IDs in public/assets/installed-packs.json to automatically swap them in.
 */
export const ASSET_MANIFEST: Record<string, AssetManifestEntry> = {
  adventurer_hero: {
    id: 'adventurer_hero',
    label: 'Quaternius animated knight (CC0 starter)',
    category: 'character',
    url: '/assets/characters/adventurer_hero.glb',
    sourcePack: 'Quaternius — Animated Knight Pack',
    sourceUrl: 'https://quaternius.itch.io/lowpoly-animated-knight',
    license: 'CC0-1.0; pinned derived GLB source documented',
    normalizeScale: 1.0,
    rotationOffsetY: 0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: true,
  },
  adventurer_animations: {
    id: 'adventurer_animations',
    label: 'Adventurer Locomotion Clips',
    category: 'animation',
    url: '/assets/animations/adventurer_locomotion.glb',
    sourcePack: 'KayKit — Character Animations / Mixamo',
    sourceUrl: 'https://kaylousberg.itch.io/kaykit-character-animations',
    license: 'CC0 1.0 Universal (KayKit)',
    normalizeScale: 1.0,
    castShadow: false,
    receiveShadow: false,
    requiredForMilestone1: true,
  },
  medieval_tavern: {
    id: 'medieval_tavern',
    label: 'Medieval Village Tavern',
    category: 'building',
    url: '/assets/buildings/tavern.glb',
    sourcePack: 'Quaternius — Medieval Village MegaKit',
    sourceUrl: 'https://quaternius.com/packs/medievalvillagemegakit.html',
    license: 'Verify CC0 vs Quaternius Asset License (QAL) in download',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: true,
  },
  medieval_house_a: {
    id: 'medieval_house_a',
    label: 'Medieval Timber House',
    category: 'building',
    url: '/assets/buildings/house_a.glb',
    sourcePack: 'Quaternius — Medieval Village MegaKit / Kenney Fantasy Town Kit',
    sourceUrl: 'https://kenney.nl/assets/fantasy-town-kit',
    license: 'CC0 1.0 Universal (Kenney) / Verify QAL (Quaternius)',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: true,
  },
  pine_tree: {
    id: 'pine_tree',
    label: 'Stylized Alpine Conifer',
    category: 'vegetation',
    url: '/assets/vegetation/pine_tree.glb',
    sourcePack: 'Quaternius — Stylized Nature MegaKit',
    sourceUrl: 'https://quaternius.itch.io/stylized-nature-megakit',
    license: 'CC0-1.0; pinned derived GLB source documented',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: true,
  },
  oak_tree: {
    id: 'oak_tree',
    label: 'Stylized Ancient Oak',
    category: 'vegetation',
    url: '/assets/vegetation/oak_tree.glb',
    sourcePack: 'Quaternius — Stylized Nature MegaKit',
    sourceUrl: 'https://quaternius.itch.io/stylized-nature-megakit',
    license: 'CC0-1.0; pinned derived GLB source documented',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: true,
  },
  dungeon_arch: {
    id: 'dungeon_arch',
    label: 'Ancient Stone Archway & Ruins',
    category: 'dungeon',
    url: '/assets/buildings/dungeon_arch.glb',
    sourcePack: 'KayKit — Dungeon Pack',
    sourceUrl: 'https://kaylousberg.itch.io/kaykit-dungeon-pack',
    license: 'CC0 1.0 Universal',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: true,
  },
  fantasy_props_crate: {
    id: 'fantasy_props_crate',
    label: 'Medieval Supply Crate & Barrel Set',
    category: 'prop',
    url: '/assets/props/supply_props.glb',
    sourcePack: 'Quaternius — Fantasy Props MegaKit',
    sourceUrl: 'https://quaternius.itch.io/fantasy-props-megakit',
    license: 'Verify CC0 vs QAL in download',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: false,
  },
  quaternius_wagon: {
    id: 'quaternius_wagon',
    label: 'Quaternius Medieval Wagon',
    category: 'prop',
    url: '/assets/props/quaternius/wagon.glb',
    sourcePack: 'Quaternius — Medieval Village MegaKit Standard',
    sourceUrl: 'https://quaternius.itch.io/medieval-village-megakit',
    license: 'CC0 1.0 Universal — Standard edition LICENSE verified by installer',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: false,
  },
  quaternius_vine: {
    id: 'quaternius_vine',
    label: 'Quaternius Medieval Wall Vine',
    category: 'prop',
    url: '/assets/props/quaternius/vine.glb',
    sourcePack: 'Quaternius — Medieval Village MegaKit Standard',
    sourceUrl: 'https://quaternius.itch.io/medieval-village-megakit',
    license: 'CC0 1.0 Universal — Standard edition LICENSE verified by installer',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: false,
  },
  quaternius_rock: {
    id: 'quaternius_rock',
    label: 'Quaternius Forest Rock',
    category: 'prop',
    url: '/assets/props/quaternius/rock.glb',
    sourcePack: 'Quaternius — Stylized Nature MegaKit Standard',
    sourceUrl: 'https://quaternius.itch.io/stylized-nature-megakit',
    license: 'CC0 1.0 Universal — Standard edition LICENSE verified by installer',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: false,
  },
  quaternius_bush: {
    id: 'quaternius_bush',
    label: 'Quaternius Forest Bush',
    category: 'vegetation',
    url: '/assets/props/quaternius/bush.glb',
    sourcePack: 'Quaternius — Stylized Nature MegaKit Standard',
    sourceUrl: 'https://quaternius.itch.io/stylized-nature-megakit',
    license: 'CC0 1.0 Universal — Standard edition LICENSE verified by installer',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: false,
  },
  quaternius_fern: {
    id: 'quaternius_fern',
    label: 'Quaternius Forest Fern',
    category: 'vegetation',
    url: '/assets/props/quaternius/fern.glb',
    sourcePack: 'Quaternius — Stylized Nature MegaKit Standard',
    sourceUrl: 'https://quaternius.itch.io/stylized-nature-megakit',
    license: 'CC0 1.0 Universal — Standard edition LICENSE verified by installer',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: false,
  },
  skeleton_warrior_future: {
    id: 'skeleton_warrior_future',
    label: 'Quaternius animated skeleton (Milestone 2)',
    category: 'enemy',
    url: '/assets/characters/skeleton_warrior.glb',
    sourcePack: 'Quaternius — Animated Monster Pack',
    sourceUrl: 'https://quaternius.itch.io/lowpoly-animated-monsters',
    license: 'CC0-1.0; pinned derived GLB source documented',
    normalizeScale: 1.0,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: false,
  },
  ...QUATERNIUS_STARTER_MANIFEST,
};

export function validateAssetManifest(
  manifest: Record<string, AssetManifestEntry> = ASSET_MANIFEST,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const seenUrls = new Set<string>();

  for (const [key, entry] of Object.entries(manifest)) {
    if (entry.id !== key) {
      errors.push(`Manifest key "${key}" does not match entry.id "${entry.id}"`);
    }
    if (!entry.url.startsWith('/assets/') || !entry.url.endsWith('.glb')) {
      errors.push(`Asset "${key}" must point to a local /assets/*.glb file`);
    }
    if (seenUrls.has(entry.url)) {
      errors.push(`Duplicate asset URL "${entry.url}" for "${key}"`);
    }
    seenUrls.add(entry.url);
    if (!entry.license || entry.license.trim().length < 3) {
      errors.push(`Asset "${key}" is missing license documentation`);
    }
    if (entry.normalizeScale <= 0) {
      errors.push(`Asset "${key}" has invalid normalizeScale`);
    }
  }

  return { valid: errors.length === 0, errors };
}
