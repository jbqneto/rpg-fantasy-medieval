import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { isMeleeTargetInArc, CombatSystem } from '../combat/CombatSystem';

describe('Real-time melee target acquisition', () => {
  it('hits a target in front and within sword reach', () => {
    expect(isMeleeTargetInArc(0, 0, 0, 0, 1.7, 2.2, Math.PI * 0.7)).toBe(true);
  });

  it('does not hit targets behind the player or outside range', () => {
    expect(isMeleeTargetInArc(0, 0, 0, 0, -1, 2.2, Math.PI * 0.7)).toBe(false);
    expect(isMeleeTargetInArc(0, 0, 0, 0, 3.2, 2.2, Math.PI * 0.7)).toBe(false);
  });

  it('lets the player defeat the skeleton using successive real-time strikes', () => {
    const collisions = new CollisionSystem();
    const combat = new CombatSystem(collisions);
    const player = new THREE.Vector3(86, 0, 10); // Guard spawns at x=86, z=12.

    try {
      for (let i = 0; i < 8 && combat.getSnapshot().enemyAlive; i++) {
        expect(combat.attack(player, 0)).toBe(true);
        combat.fixedUpdate(0.8, player, false);
      }
      expect(combat.getSnapshot().enemyAlive).toBe(false);
      expect(combat.getSnapshot().enemyHealth).toBe(0);
    } finally {
      collisions.clear();
    }
  });

  it('applies blocking and invulnerability windows in the same encounter', () => {
    const enemyTarget = new THREE.Vector3(86, 0, 13.8);
    const normal = new CombatSystem(new CollisionSystem());
    const blocked = new CombatSystem(new CollisionSystem());
    const dodged = new CombatSystem(new CollisionSystem());

    normal.fixedUpdate(0.02, enemyTarget, false);
    blocked.fixedUpdate(0.02, enemyTarget, true);
    dodged.fixedUpdate(0.02, enemyTarget, false);

    // All guards wind up at the same distance; block is held through impact.
    normal.fixedUpdate(0.5, enemyTarget, false);
    blocked.fixedUpdate(0.5, enemyTarget, true);
    dodged.fixedUpdate(0.45, enemyTarget, false);
    expect(dodged.dodge()).toBe(true);
    dodged.fixedUpdate(0.05, enemyTarget, false);

    const startHealth = normal.getSnapshot().maxHealth;
    expect(normal.getSnapshot().health).toBeLessThan(startHealth);
    expect(blocked.getSnapshot().health).toBeGreaterThan(normal.getSnapshot().health);
    expect(dodged.getSnapshot().health).toBe(startHealth);
  });

  it('respects the attack direction when the character rotates', () => {
    expect(isMeleeTargetInArc(0, 0, Math.PI / 2, 1.5, 0, 2.2, Math.PI * 0.7)).toBe(true);
    expect(isMeleeTargetInArc(0, 0, Math.PI / 2, -1, 0, 2.2, Math.PI * 0.7)).toBe(false);
  });
});
