import { describe, expect, it } from 'vitest';
import {
  CharacterAttributes,
  computeDerivedStats,
  FUTURE_ENEMY_ARCHETYPES,
  resolveDamage,
  STARTER_WEAPONS,
} from '../combat/CombatContracts';

describe('CombatContracts', () => {
  const rangerAttrs: CharacterAttributes = {
    strength: 10,
    agility: 14,
    endurance: 12,
    intellect: 8,
    willpower: 10,
    vitality: 12,
  };

  it('computes deterministic derived RPG stats from core attributes', () => {
    const stats = computeDerivedStats(rangerAttrs);
    expect(stats.maxHealth).toBe(80 + 12 * 12 + 12 * 4);
    expect(stats.maxStamina).toBe(70 + 12 * 10 + 14 * 3);
    expect(stats.maxMana).toBe(50 + 8 * 10 + 10 * 5);
    expect(stats.rangedPower).toBeGreaterThan(stats.meleePower);
  });

  it('resolves armor mitigation with asymptotic cap, heavy/crit scaling, blocking, and dodge i-frames', () => {
    const lightHit = resolveDamage(
      {
        sourceId: 'player',
        baseAmount: 20,
        damageType: 'slashing',
        isHeavyAttack: false,
        isCritical: false,
      },
      100, // 50% mitigation at 100 armor
      false,
      false,
    );
    expect(lightHit.mitigatedByArmor).toBe(10);
    expect(lightHit.finalDamage).toBe(10);

    const blockedHit = resolveDamage(
      {
        sourceId: 'enemy',
        baseAmount: 20,
        damageType: 'slashing',
        isHeavyAttack: false,
        isCritical: false,
      },
      0,
      true,
      false,
    );
    expect(blockedHit.mitigatedByBlock).toBe(14);
    expect(blockedHit.finalDamage).toBe(6);
    expect(blockedHit.staminaDrainOnBlock).toBeGreaterThanOrEqual(8);

    const dodgedHit = resolveDamage(
      {
        sourceId: 'enemy',
        baseAmount: 80,
        damageType: 'blunt',
        isHeavyAttack: true,
        isCritical: true,
      },
      0,
      false,
      true,
    );
    expect(dodgedHit.finalDamage).toBe(0);
    expect(dodgedHit.staminaDrainOnBlock).toBe(0);

    // Extreme armor never reduces damage below 25% of raw (75% cap)
    const heavyArmorHit = resolveDamage(
      {
        sourceId: 'player',
        baseAmount: 100,
        damageType: 'piercing',
        isHeavyAttack: false,
        isCritical: false,
      },
      5000,
      false,
      false,
    );
    expect(heavyArmorHit.finalDamage).toBe(25);
  });

  it('defines valid starter weapons and future enemy archetypes', () => {
    expect(STARTER_WEAPONS.ranger_yew_bow.kind).toBe('bow');
    expect(STARTER_WEAPONS.iron_arming_sword.reachMeters).toBeGreaterThan(1.5);
    expect(FUTURE_ENEMY_ARCHETYPES.length).toBeGreaterThan(0);
  });
});
