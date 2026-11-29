import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { isMeleeTargetInArc, CombatSystem } from '../combat/CombatSystem';

import { DODGE_DURATION_SEC, STARTER_WEAPONS } from '../combat/CombatContracts';

function encounter() {
  const world = new CollisionSystem();
  const combat = new CombatSystem(world);
  const player = new THREE.Vector3(86, world.getGroundInfo(86, 12).height, 10);
  function ticks(count: number, blocking = false, yaw = 0) {
    for (let i = 0; i < count; i++) combat.fixedUpdate(1 / 60, player, blocking, yaw);
    return combat.getSnapshot();
  }
  return { world, combat, player, ticks };
}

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

describe('Fixed-step encounter', () => {
  it('reserves one intent, spends on the tick and applies one hit per active window', () => {
    const {combat, player, ticks} = encounter();
    const start = combat.getSnapshot();
    expect(combat.attack(player, 0)).toBe(true);
    expect(combat.dodge()).toBe(false);
    expect(combat.getSnapshot()).toEqual(start);
    expect(ticks(1)).toMatchObject({attackPhase: 'windup', stamina: start.stamina - STARTER_WEAPONS.iron_arming_sword.staminaCostLight});
    expect(ticks(8).enemyHealth).toBe(start.enemyHealth);
    const active = ticks(1);
    expect(active.attackPhase).toBe('active');
    expect(active.enemyHealth).toBeLessThan(start.enemyHealth);
    expect(ticks(7)).toMatchObject({attackPhase: 'recovery', enemyHealth: active.enemyHealth});
    expect(combat.attack(player, 0)).toBe(false);
    expect(ticks(12)).toMatchObject({playerAction: 'idle', enemyHealth: active.enemyHealth});
  });

  it('uses current position in the active window and rejects vertical separation both ways', () => {
    const {combat, player, ticks} = encounter();
    combat.attack(player, 0);
    player.y += 10;
    const state = ticks(60);
    expect(state.health).toBe(state.maxHealth);
    expect(state.enemyHealth).toBe(state.enemyMaxHealth);
    player.y -= 10;
    expect(ticks(120).health).toBeLessThan(state.health);
  });

  it('locks guard yaw during windup and misses a player who circles behind', () => {
    const {combat, player, ticks} = encounter();
    expect(ticks(1).enemyState).toBe('windup');
    const yaw = combat.getPresentationState().yaw;
    player.z = 14;
    expect(ticks(20).enemyState).toBe('windup');
    expect(combat.getPresentationState().yaw).toBe(yaw);
    expect(ticks(9).enemyState).toBe('strike');
    const state = ticks(1);
    expect(state.enemyState).toBe('recovery');
    expect(state.health).toBe(state.maxHealth);
  });

  it('blocks only frontal strikes, holds stamina steady and breaks an exhausted guard', () => {
    const front = encounter(), back = encounter();
    const blocked = front.ticks(32, true);
    const hit = back.ticks(32, true, Math.PI);
    expect(hit.health).toBeLessThan(blocked.health);
    expect(hit.playerAction).toBe('staggered');
    expect(front.ticks(60, true).stamina).toBe(blocked.stamina);
    let state = front.combat.getSnapshot();
    for (let i = 0; i < 4000 && state.playerAction !== 'guardBroken'; i++) state = front.ticks(1, true);
    expect(state).toMatchObject({playerAction: 'guardBroken', stamina: 0});
    expect(front.combat.dodge()).toBe(false);
    expect(front.ticks(30).stamina).toBe(0);
    expect(front.ticks(60).stamina).toBeGreaterThan(0);
  });

  it('dodges a strike during the movement window and delays regeneration', () => {
    const {combat, player, ticks} = encounter();
    ticks(22);
    expect(combat.dodge()).toBe(true);
    expect(combat.attack(player, 0)).toBe(false);
    let state = ticks(Math.floor(60 * DODGE_DURATION_SEC), true);
    expect(state.playerAction).toBe('dodging');
    expect(state.health).toBe(state.maxHealth);
    state = ticks(1);
    expect(state.playerAction).toBe('idle');
    expect(ticks(10).stamina).toBe(state.stamina);
    expect(ticks(30).stamina).toBeGreaterThan(state.stamina);
  });

  it('steers around the Mossgate pillar and returns home when the player leaves the leash', () => {
    const {combat, world, player, ticks} = encounter();
    world.addBox('mossgate_main_right', 74.9, 13.5, 1.8, 1.8, 0, 0, 20);
    player.set(72.5, world.getGroundInfo(72.5, 13.5).height, 13.5);
    for (let i = 0; i < 600; i++) {
      ticks(1);
      const {x,z} = combat.getPresentationState();
      expect(Math.abs(x - 74.9) >= 0.9 || Math.abs(z - 13.5) >= 0.9).toBe(true);
    }
    expect(combat.getSnapshot().health).toBeLessThan(combat.getSnapshot().maxHealth);
    player.x = 30;
    expect(ticks(650).enemyState).toBe('idle');
    expect(combat.getPresentationState().x).toBeCloseTo(86, 1);
  });

  it('keeps defeated enemies dead and resets a defeated player with no pending action', () => {
    const {combat, player, ticks} = encounter();
    for (let i = 0; i < 20 && combat.getSnapshot().enemyAlive; i++) {
      expect(combat.attack(player, 0)).toBe(true);
      ticks(30);
    }
    expect(ticks(100).enemyState).toBe('dead');
    expect(combat.getPresentationState().alive).toBe(false);
    combat.resetAfterDefeat();
    ticks(2400);
    expect(combat.needsRespawn()).toBe(true);
    combat.resetAfterDefeat();
    const state = combat.getSnapshot();
    expect(state).toMatchObject({health: state.maxHealth, stamina: state.maxStamina, enemyAlive: true, playerAction: 'idle'});
  });
});
