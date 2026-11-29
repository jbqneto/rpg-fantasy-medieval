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

export interface BuildingPlacement {
  id: string;
  kind: 'tavern' | 'blacksmith' | 'cottage_slate' | 'cottage_thatch' | 'market_stall';
  x: number;
  z: number;
  rotationY: number;
  scale?: number;
  awningColor?: number;
}

export interface InteractableDefinition {
  id: string;
  label: string;
  title: string;
  regionName: string;
  category: 'Signpost' | 'Landmark' | 'Settlement' | 'Relic' | 'Inscription' | 'Interior';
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
  {
    id: 'cottage_north_west',
    kind: 'cottage_slate',
    x: -54,
    z: 9,
    rotationY: Math.PI * 0.32,
  },
  {
    id: 'cottage_north',
    kind: 'cottage_thatch',
    x: -36,
    z: 2,
    rotationY: Math.PI * 0.08,
  },
  {
    id: 'cottage_south_west',
    kind: 'cottage_thatch',
    x: -50,
    z: 38,
    rotationY: Math.PI * 0.65,
  },
  {
    id: 'cottage_south_east',
    kind: 'cottage_slate',
    x: -14,
    z: 36,
    rotationY: -Math.PI * 0.72,
  },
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
    x: -26,
    z: 29,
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
];

export const VILLAGE_FENCES: FenceSegment[] = [
  { x1: -62, z1: 18, x2: -59, z2: 34 },
  { x1: -56, z1: 45, x2: -40, z2: 45 },
  { x1: -48, z1: -3, x2: -30, z2: -5 },
  { x1: -11, z1: 12, x2: -5, z2: 19 },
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

// Reserved anchor points for future NPCs, quest givers & mounts (no active NPCs in this phase)
export const FUTURE_NPC_ANCHORS: FutureNpcAnchor[] = [
  { id: 'npc_innkeeper', role: 'innkeeper', x: -40.5, z: 22.8, facingY: 1.4, regionId: 'oakhaven' },
  { id: 'npc_smith', role: 'blacksmith', x: -19.2, z: 17.5, facingY: 3.0, regionId: 'oakhaven' },
  { id: 'npc_warden', role: 'warden', x: 3.4, z: -76.5, facingY: 0.1, regionId: 'highspire_keep' },
  { id: 'npc_scholar', role: 'scholar', x: 67.5, z: 18.2, facingY: -1.1, regionId: 'mossgate_ruins' },
];
