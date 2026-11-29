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
    const scene = new THREE.Scene();
    const collisions = new CollisionSystem();
    const combat = new CombatSystem(scene, collisions);
    const player = new THREE.Vector3(86, 0, 10); // Guard spawns at x=86, z=12.

    try {
      for (let i = 0; i < 8 && combat.getSnapshot().enemyAlive; i++) {
        expect(combat.attack(player, 0)).toBe(true);
        combat.fixedUpdate(0.8, player, false);
      }
      expect(combat.getSnapshot().enemyAlive).toBe(false);
      expect(combat.getSnapshot().enemyHealth).toBe(0);
    } finally {
      combat.dispose();
    }
  });

  it('respects the attack direction when the character rotates', () => {
    expect(isMeleeTargetInArc(0, 0, Math.PI / 2, 1.5, 0, 2.2, Math.PI * 0.7)).toBe(true);
    expect(isMeleeTargetInArc(0, 0, Math.PI / 2, -1, 0, 2.2, Math.PI * 0.7)).toBe(false);
  });
});
