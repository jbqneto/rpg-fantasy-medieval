export type RegionIconType =
  | 'village'
  | 'bridge'
  | 'lake'
  | 'forest'
  | 'ruins'
  | 'cavern'
  | 'castle';

export interface RegionDefinition {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  priority: number; // Higher priority wins if regions overlap
  icon: RegionIconType;
}

export interface RoadSplineDefinition {
  id: string;
  width: number;
  surface: 'cobble' | 'dirt';
  points: [number, number][]; // [x, z]
}

export type BuildingTypology = 'transverse_hall' | 'gable_front' | 'artisan_chimney';

export interface BuildingPlacement {
  id: string;
  kind: 'tavern' | 'blacksmith' | 'guardhouse' | 'cottage_slate' | 'cottage_thatch' | 'market_stall';
  x: number;
  z: number;
  rotationY: number;
  scale?: number;
  awningColor?: number;
  typology?: BuildingTypology;
}

export interface InteractableDefinition {
  id: string;
  label: string;
  title: string;
  regionName: string;
  category: 'Signpost' | 'Landmark' | 'Settlement' | 'Relic' | 'Inscription' | 'Interior' | 'NPC';
  description: string;
  x: number;
  z: number;
  radius?: number;
  kind: 'signpost' | 'noticeboard' | 'forge' | 'campfire' | 'monolith' | 'plaque' | 'rune' | 'door';
  action?: 'lore' | 'toggle_door';
  rotationY?: number;
  directions?: string[];
}

export interface CampfirePlacement {
  id: string;
  x: number;
  z: number;
  hasPointLight?: boolean;
}

export interface BannerPlacement {
  x: number;
  z: number;
  rotationY: number;
  color: number;
  trimColor: number;
  height?: number;
}

export interface FenceSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

export interface FutureNpcAnchor {
  id: string;
  role: 'innkeeper' | 'blacksmith' | 'warden' | 'scholar';
  x: number;
  z: number;
  facingY: number;
  regionId: string;
}

export interface ForestClearingDefinition {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  targetElevation: number;
}

export const WHISPERWOOD_CLEARINGS: ForestClearingDefinition[] = [
  {
    id: 'west_edge_glade',
    name: 'Whisperwood Entry Glade',
    x: 52,
    z: 20,
    radius: 10.5,
    targetElevation: 4.8,
  },
  {
    id: 'elder_oak_ring',
    name: 'Elder Oak Approach Clearing',
    x: 64,
    z: 18,
    radius: 9.5,
    targetElevation: 6.4,
  },
  {
    id: 'hollowdeep_sentinel_glade',
    name: 'Hollowdeep Sentinel Clearing',
    x: 84,
    z: 8,
    radius: 11.0,
    targetElevation: 7.4,
  },
];

export const REGIONS: RegionDefinition[] = [
  {
    id: 'oakhaven',
    name: 'Oakhaven Village',
    subtitle: 'Timber-framed crossroads settlement by Silverbrook',
    x: -36,
    z: 22,
    radius: 30,
    priority: 3,
    icon: 'village',
  },
  {
    id: 'old_arch_bridge',
    name: 'Old Arch Bridge',
    subtitle: 'Weathered masonry span over Silverbrook',
    x: 7,
    z: 26,
    radius: 13,
    priority: 4,
    icon: 'bridge',
  },
  {
    id: 'mirror_tarn',
    name: 'Mirror Tarn',
    subtitle: 'Glacial basin fed by Highspire Falls',
    x: 0,
    z: -18,
    radius: 44,
    priority: 1,
    icon: 'lake',
  },
  {
    id: 'whisperwood',
    name: 'Whisperwood',
    subtitle: 'Ancient emerald canopy of conifers and elder oaks',
    x: 68,
    z: 24,
    radius: 44,
    priority: 2,
    icon: 'forest',
  },
  {
    id: 'mossgate_ruins',
    name: 'Mossgate Ruins',
    subtitle: 'Overgrown sanctuaries of the First Wardens',
    x: 72,
    z: 16,
    radius: 17,
    priority: 5,
    icon: 'ruins',
  },
  {
    id: 'sunken_watch',
    name: 'Sunken Watch',
    subtitle: 'Crumbling lakeside watchtower and flooded arches',
    x: -36,
    z: -26,
    radius: 18,
    priority: 4,
    icon: 'ruins',
  },
  {
    id: 'hollowdeep',
    name: 'Hollowdeep Cavern',
    subtitle: 'Rune-carved stone threshold into the eastern cliffs',
    x: 100,
    z: -18,
    radius: 18,
    priority: 5,
    icon: 'cavern',
  },
  {
    id: 'highspire_keep',
    name: 'Highspire Keep',
    subtitle: 'Citadel of the Northern Crag overlooking the Vale',
    x: 0,
    z: -90,
    radius: 34,
    priority: 5,
    icon: 'castle',
  },
];

export const ROAD_SPLINES: RoadSplineDefinition[] = [
  // Spawn Overlook through Stone Arch down into Oakhaven Village Square
  {
    id: 'overlook_path',
    width: 4.4,
    surface: 'cobble',
    points: [
      [-26, 60],
      [-23, 52],
      [-20, 44],
      [-24, 34],
      [-31, 24],
      [-34, 18],
    ],
  },
  // Oakhaven Square across Old Arch Bridge to Eastern Crossroads
  {
    id: 'bridge_road',
    width: 4.6,
    surface: 'cobble',
    points: [
      [-46, 22],
      [-34, 20],
      [-22, 22],
      [-10, 25],
      [7, 26],
      [22, 25],
      [34, 23],
    ],
  },
  // Eastern Crossroads into Whisperwood, Mossgate Ruins & Hollowdeep Cavern
  {
    id: 'forest_ruins_road',
    width: 3.8,
    surface: 'dirt',
    points: [
      [32, 23],
      [48, 21],
      [62, 19],
      [72, 15],
      [82, 4],
      [90, -10],
      [98, -18],
    ],
  },
  // Eastern Crossroads north along Mirror Tarn & winding switchback up to Highspire Keep
  {
    id: 'castle_ascent_road',
    width: 5.0,
    surface: 'dirt',
    points: [
      [30, 23],
      [38, 6],
      [44, -14],
      [50, -34],
      [56, -54],
      [48, -72],
      [30, -80],
      [12, -77],
      [0, -73],
      [0, -88],
    ],
  },
  // Western Shore footpath from Oakhaven North to Sunken Watch
  {
    id: 'west_watch_path',
    width: 3.4,
    surface: 'dirt',
    points: [
      [-35, 16],
      [-39, 4],
      [-42, -10],
      [-38, -24],
      [-30, -34],
    ],
  },
];

export const VILLAGE_BUILDINGS: BuildingPlacement[] = [
  // 1. Central Square & Primary Interactive Anchors
  {
    id: 'hearth_and_stag_tavern',
    kind: 'tavern',
    x: -46,
    z: 25,
    rotationY: Math.PI * 0.48,
  },
  {
    id: 'ironoak_blacksmith',
    kind: 'blacksmith',
    x: -20,
    z: 14,
    rotationY: Math.PI * 0.92,
  },
  // 2. Via 1 — Overlook Approach & South Entry (includes 2nd Accessible Interior volume at (-31.5, 36.0))
  {
    id: 'warden_barracks_interior',
    kind: 'guardhouse',
    x: -33.5,
    z: 36,
    rotationY: 0.92,
    typology: 'transverse_hall',
  },
  {
    id: 'watch_gatehouse_south',
    kind: 'cottage_slate',
    x: -13,
    z: 45,
    rotationY: -2.05,
    typology: 'gable_front',
  },
  {
    id: 'cottage_south_west',
    kind: 'cottage_thatch',
    x: -50,
    z: 38,
    rotationY: Math.PI * 0.65,
    typology: 'artisan_chimney',
  },
  {
    id: 'weaver_cottage_south',
    kind: 'cottage_slate',
    x: -57.5,
    z: 29.5,
    rotationY: 1.7,
    typology: 'gable_front',
  },
  // 3. Via 3 — West Artisan Quarter & North Lane toward Sunken Watch
  {
    id: 'carpenter_cottage_west',
    kind: 'cottage_thatch',
    x: -56.5,
    z: 18,
    rotationY: 1.45,
    typology: 'artisan_chimney',
  },
  {
    id: 'cottage_north_west',
    kind: 'cottage_slate',
    x: -54,
    z: 9,
    rotationY: Math.PI * 0.32,
    typology: 'transverse_hall',
  },
  {
    id: 'chandler_cottage_north',
    kind: 'cottage_thatch',
    x: -46.5,
    z: 2.5,
    rotationY: 0.78,
    typology: 'artisan_chimney',
  },
  {
    id: 'cottage_north',
    kind: 'cottage_thatch',
    x: -34,
    z: 2,
    rotationY: Math.PI * 0.08,
    typology: 'gable_front',
  },
  {
    id: 'baker_cottage_north',
    kind: 'cottage_slate',
    x: -26,
    z: 5.5,
    rotationY: -0.35,
    typology: 'transverse_hall',
  },
  // 4. Via 2 — East-West High Street & Bridge Approach
  {
    id: 'cooper_workshop_east',
    kind: 'cottage_thatch',
    x: -11,
    z: 16.5,
    rotationY: 2.95,
    typology: 'artisan_chimney',
  },
  {
    id: 'apothecary_cottage_east',
    kind: 'cottage_thatch',
    x: -17.5,
    z: 30,
    rotationY: -2.65,
    typology: 'gable_front',
  },
  {
    id: 'cottage_south_east',
    kind: 'cottage_slate',
    x: -14,
    z: 36,
    rotationY: -Math.PI * 0.72,
    typology: 'transverse_hall',
  },
  // 5. Oakhaven Central Square Market Stalls (4 stalls)
  {
    id: 'market_stall_1',
    kind: 'market_stall',
    x: -31,
    z: 12,
    rotationY: 0.15,
    awningColor: 0x9c3d2d,
  },
  {
    id: 'market_stall_2',
    kind: 'market_stall',
    x: -24.5,
    z: 27,
    rotationY: -2.65,
    awningColor: 0x2f5f78,
  },
  {
    id: 'market_stall_3',
    kind: 'market_stall',
    x: -39,
    z: 34,
    rotationY: 2.3,
    awningColor: 0xb58632,
  },
  {
    id: 'market_stall_4',
    kind: 'market_stall',
    x: -40.5,
    z: 13.5,
    rotationY: 0.55,
    awningColor: 0x3b6e4c,
  },
];

export const VILLAGE_FENCES: FenceSegment[] = [
  { x1: -62, z1: 18, x2: -59, z2: 34 },
  { x1: -56, z1: 45, x2: -40, z2: 45 },
  { x1: -53, z1: -3, x2: -44, z2: -4 },
  { x1: -8.5, z1: 12, x2: -4.5, z2: 19 },
  { x1: -10, z1: 32, x2: -4, z2: 40 },
];

export const CAMPFIRES: CampfirePlacement[] = [
  { id: 'village_square_fire', x: -34, z: 25.5, hasPointLight: true },
  { id: 'sunken_watch_camp', x: -41, z: -20, hasPointLight: false },
  { id: 'forest_crossroads_camp', x: 35, z: 18, hasPointLight: true },
  { id: 'castle_courtyard_brazier', x: 0, z: -83, hasPointLight: true },
];

export const BANNERS: BannerPlacement[] = [
  { x: -5.4, z: -72.5, rotationY: 0, color: 0x26486b, trimColor: 0xd8a34a, height: 6.2 },
  { x: 5.4, z: -72.5, rotationY: 0, color: 0x26486b, trimColor: 0xd8a34a, height: 6.2 },
  { x: -9.5, z: -86, rotationY: 0.2, color: 0x822f27, trimColor: 0xd8a34a, height: 5.8 },
  { x: 9.5, z: -86, rotationY: -0.2, color: 0x822f27, trimColor: 0xd8a34a, height: 5.8 },
  { x: -3.2, z: 22.8, rotationY: 0.4, color: 0x2d5e43, trimColor: 0xd8a34a, height: 4.4 },
  { x: 17.5, z: 23.0, rotationY: -0.4, color: 0x2d5e43, trimColor: 0xd8a34a, height: 4.4 },
  { x: -38.5, z: 22.0, rotationY: 1.5, color: 0x8c3a2b, trimColor: 0xe6c373, height: 4.2 },
];

export const INTERACTABLES: InteractableDefinition[] = [
  {
    id: 'overlook_signpost',
    label: 'Wayfarer Milestone',
    title: 'The Overlook Milestone',
    regionName: 'Oakhaven Approach',
    category: 'Signpost',
    description:
      'Chiseled oak arrows point down the cobbles: West to Oakhaven Village and The Hearth & Stag; East across Old Arch Bridge into Whisperwood; North across Mirror Tarn to Highspire Keep.',
    x: -17.5,
    z: 44.5,
    radius: 4.4,
    kind: 'signpost',
    rotationY: -0.4,
    directions: ['Oakhaven', 'Highspire', 'Whisperwood'],
  },
  {
    id: 'tavern_door',
    label: 'Tavern Door',
    title: 'The Hearth & Stag Tavern',
    regionName: 'Oakhaven Village',
    category: 'Interior',
    description: 'Heavy iron-banded oak door leading into the warm taproom of The Hearth & Stag.',
    x: -41.2,
    z: 25.3,
    radius: 3.1,
    kind: 'door',
    action: 'toggle_door',
  },
  {
    id: 'warden_barracks_door',
    label: 'Warden Barracks Door',
    title: 'Oakhaven Warden Barracks & Apothecary Post',
    regionName: 'Oakhaven Village',
    category: 'Interior',
    description: 'Sturdy timber door of the Warden Outpost guarding the southern approach from the Overlook.',
    x: -31.1,
    z: 37.8,
    radius: 3.1,
    kind: 'door',
    action: 'toggle_door',
  },
  {
    id: 'tavern_board',
    label: 'Tavern Noticeboard',
    title: 'The Hearth & Stag — Wayfarer Board',
    regionName: 'Oakhaven Village',
    category: 'Settlement',
    description:
      'Pinned parchment notes speak of amber ale fresh from the cellar, timber wagons bound for the northern switchback, and strange turquoise flickers glimpsed near Hollowdeep Cavern at dusk.',
    x: -39.2,
    z: 21.8,
    radius: 3.6,
    kind: 'noticeboard',
    rotationY: Math.PI * 0.48,
  },
  {
    id: 'blacksmith_anvil',
    label: 'Ironoak Forge Anvil',
    title: 'Ironoak Forge & Bellows',
    regionName: 'Oakhaven Village',
    category: 'Settlement',
    description:
      'Coal embers still pulse beneath the stone hood. A freshly tempered ranger clasp rests beside the quenching trough, stamped with the twin-antler seal of Eldermere.',
    x: -20.5,
    z: 18.2,
    radius: 4.2,
    kind: 'forge',
  },
  {
    id: 'bridge_crossroads_sign',
    label: 'Crossroads Signpost',
    title: 'Eastbank Crossroads',
    regionName: 'Old Arch Bridge',
    category: 'Signpost',
    description:
      'Weather-worn plaques mark the junction beyond Silverbrook: North climbs the switchback road to Highspire Keep; East winds beneath the tall canopy of Whisperwood toward Mossgate Ruins.',
    x: 28.5,
    z: 22.0,
    radius: 4.4,
    kind: 'signpost',
    rotationY: 0.9,
    directions: ['Highspire Keep', 'Whisperwood', 'Oakhaven'],
  },
  {
    id: 'sunken_watch_relic',
    label: 'Fallen Watchstone',
    title: 'Inscription of the Sunken Watch',
    regionName: 'Sunken Watch',
    category: 'Relic',
    description:
      'Half-swallowed by Mirror Tarn, these arches once guarded the western causeway before winter meltwaters swelled the lake. From the parapet stones, Highspire Keep stands clear across the glass-green water.',
    x: -34.5,
    z: -24.0,
    radius: 4.5,
    kind: 'monolith',
  },
  {
    id: 'mossgate_monolith',
    label: 'Mossgate Waystone',
    title: 'Sanctuary of the Mossgate',
    regionName: 'Mossgate Ruins',
    category: 'Relic',
    description:
      'Ivy threads across fluted limestone arches raised long before Oakhaven was settled. Faint golden motes drift between the pillars whenever the wind stirs the high boughs of Whisperwood.',
    x: 72.0,
    z: 16.0,
    radius: 4.8,
    kind: 'monolith',
  },
  {
    id: 'hollowdeep_rune',
    label: 'Cavern Threshold Rune',
    title: 'The Hollowdeep Seal',
    regionName: 'Hollowdeep Cavern',
    category: 'Inscription',
    description:
      'Cool mountain air exhales from the dark stone passage. Ancient runes etched into the lintel warn travelers that the deep galleries beneath the crag remain uncharted and unlit.',
    x: 97.5,
    z: -18.0,
    radius: 4.8,
    kind: 'rune',
  },
  {
    id: 'highspire_crest',
    label: 'Citadel Gate Plaque',
    title: 'Highspire Keep — Crest of the Vale',
    regionName: 'Highspire Keep',
    category: 'Landmark',
    description:
      'Set above the gatehouse courtyard overlooking Mirror Tarn and Highspire Falls: "By stone and timber, watch the waters and the passes." From this terrace, every road in Eldermere lies in view.',
    x: 0,
    z: -79.5,
    radius: 5.0,
    kind: 'plaque',
  },
];

// Reserved anchor points for NPCs, quest givers & mounts (3 Oakhaven city NPCs + 1 Mossgate Ruins anchor)
export const FUTURE_NPC_ANCHORS: FutureNpcAnchor[] = [
  // Outside tavern_board (r 3.6) and tavern_door (r 3.1) focus radii so they never steal "Talk to".
  { id: 'npc_innkeeper', role: 'innkeeper', x: -40.0, z: 28.8, facingY: 1.4, regionId: 'oakhaven' },
  { id: 'npc_smith', role: 'blacksmith', x: -19.2, z: 17.5, facingY: 3.0, regionId: 'oakhaven' },
  { id: 'npc_warden', role: 'warden', x: -28.2, z: 33.8, facingY: 0.85, regionId: 'oakhaven' },
  { id: 'npc_scholar', role: 'scholar', x: 67.5, z: 18.2, facingY: -1.1, regionId: 'mossgate_ruins' },
];
