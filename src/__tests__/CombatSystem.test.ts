import { describe, expect, it } from 'vitest';
import { isMeleeTargetInArc } from '../combat/CombatSystem';

describe('Real-time melee target acquisition', () => {
  it('hits a target in front and within sword reach', () => {
    expect(isMeleeTargetInArc(0, 0, 0, 0, 1.7, 2.2, Math.PI * 0.7)).toBe(true);
  });

  it('does not hit targets behind the player or outside range', () => {
    expect(isMeleeTargetInArc(0, 0, 0, 0, -1, 2.2, Math.PI * 0.7)).toBe(false);
    expect(isMeleeTargetInArc(0, 0, 0, 0, 3.2, 2.2, Math.PI * 0.7)).toBe(false);
  });

  it('respects the attack direction when the character rotates', () => {
    expect(isMeleeTargetInArc(0, 0, Math.PI / 2, 1.5, 0, 2.2, Math.PI * 0.7)).toBe(true);
    expect(isMeleeTargetInArc(0, 0, Math.PI / 2, -1, 0, 2.2, Math.PI * 0.7)).toBe(false);
  });
});
