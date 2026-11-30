/**
 * Framework-agnostic Real-Time Action RPG Combat & Character Progression Contracts.
 *
 * Shared definitions and deterministic rules used by the fixed-step encounter.
 */

export const DODGE_DURATION_SEC = 0.32;

export type WeaponKind = 'one_handed_sword' | 'greatsword' | 'bow' | 'staff' | 'shield';
export type DamageType = 'slashing' | 'piercing' | 'blunt' | 'arcane' | 'fire' | 'frost';
export type CombatActionKind =
  | 'light_attack'
  | 'heavy_attack'
  | 'block'
  | 'dodge'
  | 'bow_draw'
  | 'cast_spell';

export interface CharacterAttributes {
  strength: number;
  agility: number;
  endurance: number;
  intellect: number;
  willpower: number;
  vitality: number;
}

export interface DerivedCombatStats {
  maxHealth: number;
  maxStamina: number;
  maxMana: number;
  staminaRegenPerSec: number;
  manaRegenPerSec: number;
  meleePower: number;
  rangedPower: number;
  spellPower: number;
}

export interface WeaponDefinition {
  id: string;
  name: string;
  kind: WeaponKind;
  damageType: DamageType;
  baseDamage: number;
  heavyMultiplier: number;
  staminaCostLight: number;
  staminaCostHeavy: number;
  reachMeters: number;
  swingDurationSec: number;
  windupSec: number;
  activeSec: number;
  maxVerticalReach: number;
  attachBoneSocket: 'RightHand' | 'LeftHand' | 'BackSocket';
}

export interface DamagePacket {
  sourceId: string;
  baseAmount: number;
  damageType: DamageType;
  isHeavyAttack: boolean;
  isCritical: boolean;
}

export interface DamageResolution {
  finalDamage: number;
  mitigatedByArmor: number;
  mitigatedByBlock: number;
  staminaDrainOnBlock: number;
}

export interface CombatantState {
  id: string;
  faction: 'player' | 'ally' | 'hostile' | 'wildlife';
  attributes: CharacterAttributes;
  health: number;
  stamina: number;
  mana: number;
  armorRating: number;
  isBlocking: boolean;
  isDodging: boolean;
  equippedMainHand: WeaponDefinition | null;
  equippedOffHand: WeaponDefinition | null;
}

export interface EnemyArchetypeContract {
  id: string;
  displayName: string;
  assetManifestId: string; // e.g. 'skeleton_warrior_future' (KayKit Skeletons)
  aggroRadiusMeters: number;
  leashRadiusMeters: number;
  attributes: CharacterAttributes;
  armorRating: number;
  lootTableId: string;
  /** Visual family rendered by CombatVisuals (GLB skeleton or procedural stalker). */
  visual: 'skeleton' | 'briar_stalker';
  moveSpeed: number;
  attackRange: number;
  windupSec: number;
  recoverySec: number;
  baseDamage: number;
  /** Optional forward dash during the strike (predators close distance on the hit). */
  lunge?: { speed: number; durationSec: number };
}

export interface HitQueryService {
  sweepMeleeArc(
    origin: { x: number; y: number; z: number },
    forward: { x: number; y: number; z: number },
    reachMeters: number,
    arcRadians: number,
  ): string[];
}

export const STARTER_WEAPONS: Record<string, WeaponDefinition> = {
  ranger_yew_bow: {
    id: 'ranger_yew_bow',
    name: 'Eldermere Yew Bow',
    kind: 'bow',
    damageType: 'piercing',
    baseDamage: 18,
    heavyMultiplier: 1.55,
    staminaCostLight: 10,
    staminaCostHeavy: 18,
    reachMeters: 38,
    swingDurationSec: 0.65,
    windupSec: 0.35,
    activeSec: 0.08,
    maxVerticalReach: 38,
    attachBoneSocket: 'BackSocket',
  },
  iron_arming_sword: {
    id: 'iron_arming_sword',
    name: 'Ironoak Arming Sword',
    kind: 'one_handed_sword',
    damageType: 'slashing',
    baseDamage: 16,
    heavyMultiplier: 1.65,
    staminaCostLight: 12,
    staminaCostHeavy: 24,
    reachMeters: 2.1,
    swingDurationSec: 0.48,
    windupSec: 0.16,
    activeSec: 0.10,
    maxVerticalReach: 1.25,
    attachBoneSocket: 'RightHand',
  },
};

export const FUTURE_ENEMY_ARCHETYPES: EnemyArchetypeContract[] = [
  {
    id: 'hollowdeep_skeleton_guard',
    displayName: 'Hollowdeep Restless Guard',
    assetManifestId: 'skeleton_warrior_future',
    aggroRadiusMeters: 14,
    leashRadiusMeters: 28,
    attributes: { strength: 11, agility: 8, endurance: 10, intellect: 4, willpower: 6, vitality: 10 },
    armorRating: 18,
    lootTableId: 'ruins_tier1',
    visual: 'skeleton',
    moveSpeed: 2.3,
    attackRange: 2.25,
    windupSec: 0.48,
    recoverySec: 1.3,
    baseDamage: 16,
  },
  {
    id: 'briar_stalker',
    displayName: 'Briar Stalker',
    assetManifestId: 'procedural_briar_stalker',
    // P3-07: aggro 12 / leash 22 dragged the Glade 1 stalker (11.5 m away) into the Glade 2 pack.
    aggroRadiusMeters: 10,
    leashRadiusMeters: 14,
    attributes: { strength: 8, agility: 16, endurance: 5, intellect: 2, willpower: 4, vitality: 3 },
    armorRating: 6,
    lootTableId: 'whisperwood_beast',
    visual: 'briar_stalker',
    moveSpeed: 4.2,
    attackRange: 2.6,
    windupSec: 0.3,
    recoverySec: 1.1,
    baseDamage: 11,
    lunge: { speed: 8, durationSec: 0.22 },
  },
];

export function getEnemyArchetype(id: string): EnemyArchetypeContract {
  const archetype = FUTURE_ENEMY_ARCHETYPES.find((a) => a.id === id);
  if (!archetype) throw new Error(`Unknown enemy archetype: ${id}`);
  return archetype;
}

export type LootKind = 'potion' | 'quest';

export interface LootItemDefinition {
  id: string;
  label: string;
  kind: LootKind;
  /** HP restored on pickup (potions only). */
  heal?: number;
}

export const LOOT_ITEMS: Record<string, LootItemDefinition> = {
  healing_draught: { id: 'healing_draught', label: 'Healing Draught', kind: 'potion', heal: 70 },
  relic_iron: { id: 'relic_iron', label: 'Eldermere Relic Iron', kind: 'quest' },
  mossgate_shard: { id: 'mossgate_shard', label: 'Mossgate Rune Shard', kind: 'quest' },
  briar_pelt: { id: 'briar_pelt', label: 'Briar Stalker Pelt', kind: 'quest' },
};

export interface EncounterDefinition {
  /** Unique enemy instance id (also the loot source id). */
  id: string;
  encounterId: string;
  archetypeId: string;
  x: number;
  z: number;
  /** Contextual drop for this spot; dropped once per playthrough. */
  lootItemId: string;
  /** Overrides the archetype aggro radius when a spawn sits close to another pack. */
  aggroRadiusMeters?: number;
}

/** Enemies never path west of this x: Oakhaven, Old Arch Bridge and the road are safe. */
export const SAFE_ZONE_MIN_X = 14;

/** Deterministic Whisperwood encounters, west (easy) to east (guard). */
export const WHISPERWOOD_ENCOUNTERS: EncounterDefinition[] = [
  { id: 'glade1_stalker', encounterId: 'whisperwood_glade_1', archetypeId: 'briar_stalker', x: 52, z: 20, lootItemId: 'healing_draught' },
  { id: 'glade2_stalker', encounterId: 'whisperwood_glade_2', archetypeId: 'briar_stalker', x: 63, z: 16.5, lootItemId: 'briar_pelt' },
  { id: 'glade2_skeleton', encounterId: 'whisperwood_glade_2', archetypeId: 'hollowdeep_skeleton_guard', x: 65.5, z: 19.5, lootItemId: 'relic_iron' },
  // (73.4, 14): (74, 14) started 0.3 m inside a ruin collider. Aggro 8 keeps it out of the Glade 2 pack 9.6 m away.
  { id: 'mossgate_skeleton', encounterId: 'mossgate_ruins', archetypeId: 'hollowdeep_skeleton_guard', x: 73.4, z: 14, lootItemId: 'mossgate_shard', aggroRadiusMeters: 8 },
  { id: 'glade3_guard', encounterId: 'whisperwood_glade_3', archetypeId: 'hollowdeep_skeleton_guard', x: 86, z: 12, lootItemId: 'relic_iron' },
];

export function computeDerivedStats(attrs: CharacterAttributes): DerivedCombatStats {
  return {
    maxHealth: Math.round(80 + attrs.vitality * 12 + attrs.endurance * 4),
    maxStamina: Math.round(70 + attrs.endurance * 10 + attrs.agility * 3),
    maxMana: Math.round(50 + attrs.intellect * 10 + attrs.willpower * 5),
    staminaRegenPerSec: Number((14 + attrs.endurance * 0.9).toFixed(2)),
    manaRegenPerSec: Number((6 + attrs.willpower * 0.65).toFixed(2)),
    meleePower: Number((1 + attrs.strength * 0.045).toFixed(3)),
    rangedPower: Number((1 + attrs.agility * 0.045).toFixed(3)),
    spellPower: Number((1 + attrs.intellect * 0.05).toFixed(3)),
  };
}

/**
 * Pure deterministic damage calculation with asymptotic armor curve and directional blocking.
 */
export function resolveDamage(
  packet: DamagePacket,
  defenderArmor: number,
  isBlocking: boolean,
  isDodging = false,
): DamageResolution {
  if (isDodging) {
    return {
      finalDamage: 0,
      mitigatedByArmor: 0,
      mitigatedByBlock: 0,
      staminaDrainOnBlock: 0,
    };
  }

  let raw = Math.max(0, packet.baseAmount);
  if (packet.isHeavyAttack) raw *= 1.5;
  if (packet.isCritical) raw *= 1.5;

  // Asymptotic armor mitigation capped at 75% (Skyrim-inspired smooth curve)
  const effectiveArmor = Math.max(0, defenderArmor);
  const armorMitigationRatio = Math.min(0.75, effectiveArmor / (effectiveArmor + 100));
  const mitigatedByArmor = raw * armorMitigationRatio;
  let afterArmor = raw - mitigatedByArmor;

  let mitigatedByBlock = 0;
  let staminaDrainOnBlock = 0;
  if (isBlocking) {
    const blockRatio = packet.isHeavyAttack ? 0.5 : 0.7;
    mitigatedByBlock = afterArmor * blockRatio;
    afterArmor -= mitigatedByBlock;
    staminaDrainOnBlock = Math.round(Math.max(8, raw * (packet.isHeavyAttack ? 0.55 : 0.35)));
  }

  return {
    finalDamage: Math.max(1, Math.round(afterArmor)),
    mitigatedByArmor: Math.round(mitigatedByArmor),
    mitigatedByBlock: Math.round(mitigatedByBlock),
    staminaDrainOnBlock,
  };
}
