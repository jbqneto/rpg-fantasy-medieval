import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { isMeleeTargetInArc, CombatSystem } from '../combat/CombatSystem';

import {
  DODGE_DURATION_SEC, EncounterDefinition, getEnemyArchetype, SAFE_ZONE_MIN_X, STARTER_WEAPONS,
  WHISPERWOOD_ENCOUNTERS,
} from '../combat/CombatContracts';
import { WorldEventBus } from '../core/EventBus';

const GUARD_AT_86: EncounterDefinition = {
  id: 'test_guard', encounterId: 'test', archetypeId: 'hollowdeep_skeleton_guard', x: 86, z: 12, lootItemId: 'relic_iron',
};

function encounter(encounters: EncounterDefinition[] = [GUARD_AT_86]) {
  const world = new CollisionSystem();
  const events = new WorldEventBus();
  const combat = new CombatSystem(world, events, encounters);
  const player = new THREE.Vector3(86, world.getGroundInfo(86, 12).height, 10);
  function ticks(count: number, blocking = false, yaw = 0) {
    for (let i = 0; i < count; i++) combat.fixedUpdate(1 / 60, player, blocking, yaw);
    return combat.getSnapshot();
  }
  const enemy = (i = 0) => combat.getEnemyPresentations()[i];
  return { world, events, combat, player, ticks, enemy };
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
    const yaw = combat.getEnemyPresentations()[0].yaw;
    player.z = 14;
    expect(ticks(20).enemyState).toBe('windup');
    expect(combat.getEnemyPresentations()[0].yaw).toBe(yaw);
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
      const {x,z} = combat.getEnemyPresentations()[0];
      expect(Math.abs(x - 74.9) >= 0.9 || Math.abs(z - 13.5) >= 0.9).toBe(true);
    }
    expect(combat.getSnapshot().health).toBeLessThan(combat.getSnapshot().maxHealth);
    player.x = 30;
    expect(ticks(650).enemyState).toBe('idle');
    expect(combat.getEnemyPresentations()[0].x).toBeCloseTo(86, 1);
  });

  it('keeps defeated enemies dead and resets a defeated player with no pending action', () => {
    const {combat, player, ticks} = encounter();
    for (let i = 0; i < 20 && combat.getSnapshot().enemyAlive; i++) {
      expect(combat.attack(player, 0)).toBe(true);
      ticks(30);
    }
    expect(ticks(100).enemyState).toBe('dead');
    expect(combat.getEnemyPresentations()[0].alive).toBe(false);
    combat.resetAfterDefeat();
    ticks(2400);
    expect(combat.needsRespawn()).toBe(true);
    combat.resetAfterDefeat();
    const state = combat.getSnapshot();
    expect(state).toMatchObject({health: state.maxHealth, stamina: state.maxStamina, enemyAlive: true, playerAction: 'idle'});
  });
});

/** Swing at enemy `i` until it dies (yaw aimed at it each swing). */
function killEnemy(e: ReturnType<typeof encounter>, i = 0) {
  for (let n = 0; n < 60 && !e.enemy(i).dead; n++) {
    const { x, z } = e.enemy(i);
    e.combat.attack(e.player, Math.atan2(x - e.player.x, z - e.player.z));
    e.ticks(30, false, Math.atan2(x - e.player.x, z - e.player.z));
  }
  expect(e.enemy(i).dead).toBe(true);
}

describe('Whisperwood encounters (P3-03..P3-06)', () => {
  it('spawns 4 deterministic encounters east of the safe zone with a faster, frailer stalker', () => {
    const combat = new CombatSystem(new CollisionSystem());
    const enemies = combat.getEnemyPresentations();
    expect(enemies.map((e) => e.id)).toEqual(WHISPERWOOD_ENCOUNTERS.map((e) => e.id));
    expect(new Set(WHISPERWOOD_ENCOUNTERS.map((e) => e.encounterId)).size).toBe(4);
    expect(enemies.every((e) => e.x >= SAFE_ZONE_MIN_X)).toBe(true);
    const stalker = getEnemyArchetype('briar_stalker');
    const guard = getEnemyArchetype('hollowdeep_skeleton_guard');
    expect(stalker.moveSpeed).toBeGreaterThan(guard.moveSpeed);
    expect(stalker.windupSec).toBeLessThan(guard.windupSec);
    expect(stalker.visual).not.toBe(guard.visual);
    expect(stalker.lunge).toBeDefined();
  });

  it('stalker lunges forward on the strike and connects', () => {
    const e = encounter([{ ...GUARD_AT_86, id: 'stalker', archetypeId: 'briar_stalker' }]);
    e.player.z = 12 - 2.5;
    e.ticks(1);
    expect(e.combat.getSnapshot().enemyState).toBe('windup');
    const before = e.enemy().z;
    let lunged = false;
    for (let i = 0; i < 40; i++) {
      e.ticks(1);
      lunged ||= e.enemy().lunging;
    }
    expect(lunged).toBe(true);
    expect(e.enemy().z).toBeLessThan(before);
    expect(e.combat.getSnapshot().health).toBeLessThan(e.combat.getSnapshot().maxHealth);
  });

  it('never chases into the town safe zone and ignores players inside it', () => {
    const e = encounter([{ ...GUARD_AT_86, x: 18, z: 12 }]);
    e.player.set(15, e.world.getGroundInfo(15, 12).height, 12);
    for (let i = 0; i < 600; i++) {
      e.ticks(1);
      e.player.x = Math.max(8, e.player.x - 0.02);
      expect(e.enemy().x).toBeGreaterThanOrEqual(SAFE_ZONE_MIN_X);
      expect(e.enemy().y).toBeCloseTo(e.world.getGroundInfo(e.enemy().x, e.enemy().z).height, 5);
    }
    expect(e.enemy().engaged).toBe(false);
  });

  it('keeps packmates apart while chasing', () => {
    const e = encounter([GUARD_AT_86, { ...GUARD_AT_86, id: 'test_guard_2', x: 86.4 }]);
    e.player.z = 4;
    for (let i = 0; i < 240; i++) e.ticks(1);
    expect(Math.hypot(e.enemy(0).x - e.enemy(1).x, e.enemy(0).z - e.enemy(1).z)).toBeGreaterThan(0.5);
  });

  it('drops contextual loot once, heals on a potion, counts quest items and emits events', () => {
    const e = encounter([
      { ...GUARD_AT_86, id: 'a', lootItemId: 'healing_draught' },
      { ...GUARD_AT_86, id: 'b', x: 86.8, lootItemId: 'relic_iron' },
    ]);
    const killed: string[] = [];
    const collected: { itemId: string; healed: number; count: number }[] = [];
    e.events.on('enemyKilled', ({ enemyId }) => killed.push(enemyId));
    e.events.on('lootCollected', (p) => collected.push(p));

    killEnemy(e, 0);
    killEnemy(e, 1);
    expect(killed).toEqual(['a', 'b']);
    expect(e.combat.getLootPresentations().map((l) => l.itemId).sort()).toEqual(['healing_draught', 'relic_iron']);
    const hurt = e.combat.getSnapshot().health;

    for (const drop of e.combat.getLootPresentations()) {
      e.player.set(drop.x, drop.y, drop.z);
      e.ticks(1); // proximity pickup
    }
    expect(e.combat.getLootPresentations()).toHaveLength(0);
    expect(collected.map((c) => c.itemId).sort()).toEqual(['healing_draught', 'relic_iron']);
    const potion = collected.find((c) => c.itemId === 'healing_draught')!;
    expect(e.combat.getSnapshot().health).toBe(Math.min(e.combat.getSnapshot().maxHealth, hurt + potion.healed));
    expect(e.combat.getSnapshot().questItems).toEqual({ relic_iron: 1 });

    // Respawned enemies can be fought again but never drop twice.
    e.combat.resetAfterDefeat();
    e.player.set(86, e.world.getGroundInfo(86, 10).height, 10);
    e.ticks(100);
    killEnemy(e, 0);
    expect(e.combat.getLootPresentations()).toHaveLength(0);
  });

  it('collects with E only inside the interact radius', () => {
    const e = encounter();
    killEnemy(e);
    const [drop] = e.combat.getLootPresentations();
    e.player.set(drop.x + 5, drop.y, drop.z);
    expect(e.combat.collectLoot(e.player)).toBe(false);
    e.player.set(drop.x + 2, drop.y, drop.z);
    e.ticks(1);
    expect(e.combat.getSnapshot().nearbyLoot).toBe('Eldermere Relic Iron');
    expect(e.combat.collectLoot(e.player)).toBe(true);
    expect(e.combat.collectLoot(e.player)).toBe(false);
  });
});
