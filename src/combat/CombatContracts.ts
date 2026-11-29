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
  },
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
