import type { InteractableDefinition, RegionDefinition } from '../config/worldData';

export interface WorldEvents {
  regionEntered: { region: RegionDefinition; previousId: string | null };
  interactableFocused: { interactable: InteractableDefinition | null };
  interactableActivated: { interactable: InteractableDefinition };
  playerCollision: { intensity: number; normalX: number; normalZ: number };
  playerLanded: { impactSpeed: number; surface: string };
  enemyDamaged: { enemyId: string; archetypeId: string; x: number; y: number; z: number; remainingHealth: number };
  enemyKilled: { enemyId: string; archetypeId: string; encounterId: string; x: number; z: number };
  lootCollected: { lootId: string; itemId: string; kind: 'potion' | 'quest'; healed: number; count: number };
}

type EventHandler<T> = (payload: T) => void;

export class WorldEventBus {
  private listeners = new Map<keyof WorldEvents, Set<EventHandler<unknown>>>();

  on<K extends keyof WorldEvents>(event: K, handler: EventHandler<WorldEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as EventHandler<unknown>);
    return () => {
      set?.delete(handler as EventHandler<unknown>);
    };
  }

  emit<K extends keyof WorldEvents>(event: K, payload: WorldEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => fn(payload));
  }

  clear(): void {
    this.listeners.clear();
  }
}

/**
 * Clean extension contracts reserved for future RPG systems
 * (NPC Dialogue, Quests, Combat, Inventory, Mounts, Enemies).
 * Intentionally unimplemented in this exploration vertical slice.
 */
export interface GameplayExtensionContext {
  events: WorldEventBus;
  getPlayerPosition: () => { x: number; y: number; z: number };
  getCurrentRegionId: () => string | null;
}

export interface GameplayExtensionModule {
  readonly id: string;
  readonly domain: 'dialogue' | 'quest' | 'combat' | 'inventory' | 'mount' | 'enemy';
  onAttach(ctx: GameplayExtensionContext): void;
  onUpdate?(dt: number): void;
  onDetach?(): void;
}

export class GameplayExtensionRegistry {
  private modules = new Map<string, GameplayExtensionModule>();
  private ctx: GameplayExtensionContext | null = null;

  initialize(ctx: GameplayExtensionContext): void {
    this.ctx = ctx;
    this.modules.forEach((mod) => mod.onAttach(ctx));
  }

  register(module: GameplayExtensionModule): void {
    this.modules.set(module.id, module);
    if (this.ctx) {
      module.onAttach(this.ctx);
    }
  }

  update(dt: number): void {
    this.modules.forEach((mod) => mod.onUpdate?.(dt));
  }

  dispose(): void {
    this.modules.forEach((mod) => mod.onDetach?.());
    this.modules.clear();
    this.ctx = null;
  }
}
