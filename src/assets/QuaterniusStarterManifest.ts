import type { AssetManifestEntry } from './AssetManifest';

/**
 * Small, curated set of CC0 medieval meshes, not an entire asset pack.
 * Pinned download details live in scripts/assets/bootstrap-quaternius.mjs.
 */
const VILLAGE = 'https://quaternius.itch.io/medieval-village-megakit';
const NATURE = 'https://quaternius.itch.io/stylized-nature-megakit';
const license = 'CC0-1.0 (source pack; check mirror provenance in docs/THIRD_PARTY_ASSETS.md)';

function asset(
  id: string,
  label: string,
  category: AssetManifestEntry['category'],
  url: string,
  sourcePack: string,
  sourceUrl: string,
): AssetManifestEntry {
  return {
    id, label, category, url, sourcePack, sourceUrl, license,
    normalizeScale: 1,
    castShadow: true,
    receiveShadow: true,
    requiredForMilestone1: false,
  };
}

export const QUATERNIUS_STARTER_MANIFEST: Record<string, AssetManifestEntry> = {
  modular_wall: asset('modular_wall', 'Plaster cottage wall', 'building',
    '/assets/buildings/wall_plaster.glb', 'Medieval Village MegaKit', VILLAGE),
  modular_window: asset('modular_window', 'Medieval cottage window wall', 'building',
    '/assets/buildings/wall_window.glb', 'Medieval Village MegaKit', VILLAGE),
  modular_door: asset('modular_door', 'Cottage round doorway wall', 'building',
    '/assets/buildings/wall_door.glb', 'Medieval Village MegaKit', VILLAGE),
  modular_roof_small: asset('modular_roof_small', 'Slate tile roof module', 'building',
    '/assets/buildings/roof_small.glb', 'Medieval Village MegaKit', VILLAGE),
  modular_roof_large: asset('modular_roof_large', 'Large tile roof module', 'building',
    '/assets/buildings/roof_large.glb', 'Medieval Village MegaKit', VILLAGE),
  prop_wagon: asset('prop_wagon', 'Medieval wagon', 'prop',
    '/assets/props/wagon.glb', 'Medieval Village MegaKit', VILLAGE),
  prop_vine: asset('prop_vine', 'Climbing vine', 'prop',
    '/assets/props/vine.glb', 'Medieval Village MegaKit', VILLAGE),
  prop_fence: asset('prop_fence', 'Wooden fence segment', 'prop',
    '/assets/props/fence.glb', 'Medieval Village MegaKit', VILLAGE),
  quaternius_sword: asset('quaternius_sword', 'One-handed medieval sword', 'prop',
    '/assets/props/sword.glb', 'Animated Knight Pack', 'https://quaternius.itch.io/lowpoly-animated-knight'),
  pine_tree_alt: asset('pine_tree_alt', 'Second pine tree silhouette', 'vegetation',
    '/assets/vegetation/pine_tree_alt.glb', 'Stylized Nature MegaKit', NATURE),
  oak_tree_alt: asset('oak_tree_alt', 'Second broadleaf silhouette', 'vegetation',
    '/assets/vegetation/oak_tree_alt.glb', 'Stylized Nature MegaKit', NATURE),
  rock_medium_a: asset('rock_medium_a', 'Mossy mid-sized boulder A', 'vegetation',
    '/assets/vegetation/rock_medium_a.glb', 'Stylized Nature MegaKit', NATURE),
  rock_medium_b: asset('rock_medium_b', 'Mossy mid-sized boulder B', 'vegetation',
    '/assets/vegetation/rock_medium_b.glb', 'Stylized Nature MegaKit', NATURE),
  flower_group: asset('flower_group', 'Wildflower cluster', 'vegetation',
    '/assets/vegetation/flowers.glb', 'Stylized Nature MegaKit', NATURE),
};
