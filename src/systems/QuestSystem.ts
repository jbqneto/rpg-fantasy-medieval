import type { SavedQuestPhase, SavedQuestState } from './SaveSystem';

export type QuestPhase = SavedQuestPhase;

export const CANONICAL_QUEST_ID = 'q_mossgate_patrol' as const;
export const CANONICAL_QUEST_TITLE = 'Shadows Over Mossgate';
export const DEFAULT_REQUIRED_ENEMIES = 2;

const ACCEPTED_QUEST_ALIASES: ReadonlySet<string> = new Set([
  'q_mossgate_patrol',
  'q_hearth_supplies',
  'q_ruin_iron',
]);

const FOREST_REGIONS: ReadonlySet<string> = new Set([
  'whisperwood',
  'mossgate_ruins',
  'hollowdeep',
]);

const RELIC_LOOT_IDS: ReadonlySet<string> = new Set([
  'mossgate_monolith',
  'mossgate_ward_seal',
  'eldershard_steel',
  'loot_mossgate_relic',
  'hearth_salt_relic',
]);

export interface QuestObjectiveProgress {
  enemiesDefeated: number;
  requiredEnemies: number;
  defeatedArchetypes: string[];
  relicCollected: boolean;
}

export interface QuestStateSnapshot {
  questId: typeof CANONICAL_QUEST_ID;
  title: string;
  phase: QuestPhase;
  acceptedFromNpcId: string | null;
  objectiveText: string;
  progress: QuestObjectiveProgress;
  rewardGranted: boolean;
}

/**
 * Pure, deterministic state machine for the vertical-slice questline (P4-02).
 * Follows docs/production/QUESTLINE_SPEC.md:
 *   not_started -> accepted -> in_forest -> ready_to_turn_in -> completed
 */
export class QuestSystem {
  private phase: QuestPhase = 'not_started';
  private acceptedFromNpcId: string | null = null;
  private enemiesDefeated = 0;
  private readonly requiredEnemies: number;
  private readonly defeatedEnemyIds = new Set<string>();
  private readonly defeatedArchetypes = new Set<string>();
  private readonly collectedLootIds = new Set<string>();
  private relicCollected = false;
  private rewardGranted = false;

  constructor(requiredEnemies: number = DEFAULT_REQUIRED_ENEMIES) {
    this.requiredEnemies = Math.max(1, Math.floor(requiredEnemies));
  }

  /**
   * Accepts the quest from any Oakhaven NPC ('q_mossgate_patrol', 'q_hearth_supplies', or 'q_ruin_iron').
   * Idempotent: calling acceptQuest() when already accepted or further along does not reset progress.
   */
  acceptQuest(questId: string = CANONICAL_QUEST_ID, npcId: string = 'npc_warden'): boolean {
    if (questId && !ACCEPTED_QUEST_ALIASES.has(questId)) {
      return false;
    }
    if (this.phase !== 'not_started') {
      return false;
    }
    this.phase = 'accepted';
    this.acceptedFromNpcId = npcId || 'npc_warden';
    this.evaluateObjectiveCompletion();
    return true;
  }

  /**
   * Transitions from 'accepted' to 'in_forest' when entering Whisperwood or Mossgate Ruins.
   */
  recordRegionEntered(regionId: string): boolean {
    if (!FOREST_REGIONS.has(regionId)) return false;
    if (this.phase === 'accepted') {
      this.phase = 'in_forest';
      this.evaluateObjectiveCompletion();
      return true;
    }
    return false;
  }

  /**
   * Records an enemy kill. Deduplicates by encounter/instance ID when provided so the same
   * death frame never increments the counter twice.
   */
  recordEnemyKilled(enemyId: string, archetypeId?: string): boolean {
    if (this.phase === 'not_started' || this.phase === 'completed') {
      return false;
    }
    const cleanId = enemyId.trim();
    if (!cleanId || this.defeatedEnemyIds.has(cleanId)) {
      return false;
    }
    this.defeatedEnemyIds.add(cleanId);
    this.enemiesDefeated++;
    if (archetypeId && archetypeId.trim().length > 0) {
      this.defeatedArchetypes.add(archetypeId.trim());
    } else {
      this.defeatedArchetypes.add(cleanId);
    }

    if (this.phase === 'accepted') {
      this.phase = 'in_forest';
    }
    this.evaluateObjectiveCompletion();
    return true;
  }

  /**
   * Records a loot drop pickup or Mossgate monolith relic recovery.
   * Idempotent per lootId: spamming interact never duplicates pickups.
   */
  recordLootCollected(lootId: string, isRelic: boolean = true): boolean {
    if (this.phase === 'not_started' || this.phase === 'completed') {
      return false;
    }
    const cleanId = lootId.trim();
    if (!cleanId || this.collectedLootIds.has(cleanId)) {
      return false;
    }
    this.collectedLootIds.add(cleanId);
    if (isRelic || RELIC_LOOT_IDS.has(cleanId)) {
      this.relicCollected = true;
    }

    if (this.phase === 'accepted') {
      this.phase = 'in_forest';
    }
    this.evaluateObjectiveCompletion();
    return true;
  }

  hasCollectedLoot(lootId: string): boolean {
    return this.collectedLootIds.has(lootId.trim());
  }

  /**
   * Preserves quest progress and collected relics when the player dies and respawns in Oakhaven/Overlook.
   */
  onPlayerDefeatedAndRespawned(): void {
    // Quest phase, defeated count, and collected relic are intentionally preserved across death/respawn (Gate D).
    this.evaluateObjectiveCompletion();
  }

  canTurnIn(): boolean {
    return (
      this.phase === 'ready_to_turn_in' &&
      this.enemiesDefeated >= this.requiredEnemies &&
      this.relicCollected &&
      !this.rewardGranted
    );
  }

  /**
   * Completes the quest and grants the reward exactly once.
   * Returns true on the single transition that grants the reward; false on premature or duplicate calls.
   */
  completeQuest(npcId?: string): boolean {
    if (npcId && !npcId.startsWith('npc_')) {
      return false;
    }
    if (!this.canTurnIn()) {
      return false;
    }
    this.phase = 'completed';
    this.rewardGranted = true;
    return true;
  }

  private evaluateObjectiveCompletion(): void {
    if (this.phase === 'accepted' || this.phase === 'in_forest') {
      if (this.enemiesDefeated >= this.requiredEnemies && this.relicCollected) {
        this.phase = 'ready_to_turn_in';
      }
    }
  }

  private computeObjectiveText(): string {
    switch (this.phase) {
      case 'not_started':
        return 'Speak with Warden Elise Marrow or the townsfolk in Oakhaven Square';
      case 'accepted':
        return 'Cross Old Arch Bridge into Whisperwood and reach Mossgate Ruins';
      case 'in_forest': {
        const kills = Math.min(this.enemiesDefeated, this.requiredEnemies);
        const relic = this.relicCollected ? 1 : 0;
        return `Clear the Whisperwood road (${kills}/${this.requiredEnemies}) and recover the Mossgate Relic (${relic}/1)`;
      }
      case 'ready_to_turn_in':
        return 'Return across Old Arch Bridge to Oakhaven and report to Warden Elise Marrow';
      case 'completed':
        return 'Mossgate Road Secured — Oakhaven is safe';
    }
  }

  getSnapshot(): QuestStateSnapshot {
    return {
      questId: CANONICAL_QUEST_ID,
      title: CANONICAL_QUEST_TITLE,
      phase: this.phase,
      acceptedFromNpcId: this.acceptedFromNpcId,
      objectiveText: this.computeObjectiveText(),
      progress: {
        enemiesDefeated: this.enemiesDefeated,
        requiredEnemies: this.requiredEnemies,
        defeatedArchetypes: Array.from(this.defeatedArchetypes),
        relicCollected: this.relicCollected,
      },
      rewardGranted: this.rewardGranted,
    };
  }

  toSaveData(): SavedQuestState {
    return {
      id: CANONICAL_QUEST_ID,
      state: this.phase,
      enemiesDefeated: this.enemiesDefeated,
      relicCollected: this.relicCollected,
      rewardGranted: this.rewardGranted,
      collectedLootIds: Array.from(this.collectedLootIds),
    };
  }

  restoreFromSave(saved: SavedQuestState | null | undefined): void {
    this.defeatedEnemyIds.clear();
    this.defeatedArchetypes.clear();
    this.collectedLootIds.clear();

    if (!saved) {
      this.phase = 'not_started';
      this.acceptedFromNpcId = null;
      this.enemiesDefeated = 0;
      this.relicCollected = false;
      this.rewardGranted = false;
      return;
    }

    this.enemiesDefeated = Math.max(0, Math.floor(saved.enemiesDefeated || 0));
    for (let i = 0; i < this.enemiesDefeated; i++) {
      this.defeatedEnemyIds.add(`restored_enemy_${i}`);
    }
    this.relicCollected = Boolean(saved.relicCollected);
    if (Array.isArray(saved.collectedLootIds)) {
      for (const id of saved.collectedLootIds) {
        if (typeof id === 'string' && id.trim().length > 0) {
          this.collectedLootIds.add(id.trim());
        }
      }
    }

    const objectivesMet = this.enemiesDefeated >= this.requiredEnemies && this.relicCollected;
    if (saved.state === 'completed' && objectivesMet) {
      this.phase = 'completed';
      this.rewardGranted = true;
      this.acceptedFromNpcId = this.acceptedFromNpcId ?? 'npc_warden';
    } else if (saved.state === 'ready_to_turn_in' && objectivesMet) {
      this.phase = 'ready_to_turn_in';
      this.rewardGranted = false;
      this.acceptedFromNpcId = this.acceptedFromNpcId ?? 'npc_warden';
    } else if (saved.state === 'in_forest' || saved.state === 'ready_to_turn_in' || saved.state === 'completed') {
      // Downgrade safely if save claims ready_to_turn_in/completed without meeting objectives
      this.phase = objectivesMet ? 'ready_to_turn_in' : 'in_forest';
      this.rewardGranted = false;
      this.acceptedFromNpcId = this.acceptedFromNpcId ?? 'npc_warden';
    } else if (saved.state === 'accepted') {
      this.phase = objectivesMet ? 'ready_to_turn_in' : 'accepted';
      this.rewardGranted = false;
      this.acceptedFromNpcId = this.acceptedFromNpcId ?? 'npc_warden';
    } else {
      this.phase = 'not_started';
      this.acceptedFromNpcId = null;
      this.rewardGranted = false;
    }
  }
}
