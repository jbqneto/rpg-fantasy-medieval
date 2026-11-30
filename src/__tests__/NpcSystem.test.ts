import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { NPC_DIALOGUES } from '../config/dialogues';
import type { CollisionSystem } from '../core/CollisionSystem';
import { computeNpcLookYaw, NpcSystem } from '../world/NpcSystem';

describe('computeNpcLookYaw', () => {
  it('keeps the authored facing when the player is far away', () => {
    expect(computeNpcLookYaw(1.2, 0, 0, 50, 50)).toBe(1.2);
  });

  it('turns toward a nearby player within the clamp', () => {
    // Player straight along +X: atan2(1, 0) = PI/2, inside ±0.45PI of base 0.3.
    expect(computeNpcLookYaw(0.3, 0, 0, 2, 0)).toBeCloseTo(Math.PI / 2);
  });

  it('clamps the turn when the player stands behind the NPC', () => {
    const yaw = computeNpcLookYaw(0, 0, 0, 0.1, -3);
    expect(Math.abs(yaw)).toBeCloseTo(Math.PI * 0.45);
  });
});

describe('NpcSystem', () => {
  it('spawns the three Oakhaven anchors with compact camera-blocking colliders and talk interactables', () => {
    const cylinders: { id: string; radius: number; blocksCamera: boolean }[] = [];
    const collisions = {
      getGroundInfo: () => ({ height: 4 }),
      addCylinder: (id: string, _x: number, _z: number, radius: number, _minY: number, _maxY: number, blocksCamera: boolean) =>
        cylinders.push({ id, radius, blocksCamera }),
    } as unknown as CollisionSystem;
    const scene = new THREE.Scene();
    const npcs = new NpcSystem(scene, collisions);

    expect(npcs.interactables.map((i) => i.id)).toEqual(['npc_innkeeper', 'npc_smith', 'npc_warden']);
    expect(npcs.interactables.every((i) => i.category === 'NPC' && i.description === NPC_DIALOGUES[i.id].greeting)).toBe(true);
    expect(cylinders).toHaveLength(3);
    expect(cylinders.every((c) => c.radius <= 0.4 && c.blocksCamera)).toBe(true);
    expect(scene.children.filter((c) => c.name.startsWith('Npc_'))).toHaveLength(3);

    npcs.dispose();
    expect(scene.children.filter((c) => c.name.startsWith('Npc_'))).toHaveLength(0);
  });
});

describe('NPC_DIALOGUES', () => {
  it('gives every Oakhaven NPC an accept (with quest), an ask (with reply) and a closing farewell', () => {
    for (const id of ['npc_innkeeper', 'npc_smith', 'npc_warden']) {
      const kinds = NPC_DIALOGUES[id].choices.map((c) => c.kind);
      expect(kinds).toEqual(['accept', 'ask', 'farewell']);
      const [accept, ask, farewell] = NPC_DIALOGUES[id].choices;
      expect(accept.questId && accept.reply).toBeTruthy();
      expect(ask.reply).toBeTruthy();
      expect(farewell.reply).toBeUndefined();
      expect(new Set(NPC_DIALOGUES[id].choices.map((c) => c.id)).size).toBe(3);
    }
  });
});
