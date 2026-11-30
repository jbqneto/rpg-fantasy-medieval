import { describe, expect, it } from 'vitest';
import { CANONICAL_QUEST_ID, QuestSystem } from '../systems/QuestSystem';

describe('QuestSystem (P4-02 deterministic quest state machine)', () => {
  it('transitions strictly through not_started -> accepted -> in_forest -> ready_to_turn_in -> completed', () => {
    const quest = new QuestSystem(2);
    expect(quest.getSnapshot().phase).toBe('not_started');
    expect(quest.getSnapshot().objectiveText).toContain('Speak with Warden Elise Marrow');

    // 1. Accept quest in Oakhaven
    expect(quest.acceptQuest('q_mossgate_patrol', 'npc_warden')).toBe(true);
    expect(quest.getSnapshot().phase).toBe('accepted');
    expect(quest.getSnapshot().acceptedFromNpcId).toBe('npc_warden');
    expect(quest.getSnapshot().objectiveText).toContain('Cross Old Arch Bridge');

    // 2. Enter Whisperwood
    expect(quest.recordRegionEntered('whisperwood')).toBe(true);
    expect(quest.getSnapshot().phase).toBe('in_forest');
    expect(quest.getSnapshot().objectiveText).toContain('(0/2)');

    // 3. Defeat first enemy archetype
    expect(quest.recordEnemyKilled('enc_glade_1', 'hollowdeep_skeleton_guard')).toBe(true);
    expect(quest.getSnapshot().phase).toBe('in_forest');
    expect(quest.getSnapshot().progress.enemiesDefeated).toBe(1);

    // 4. Collect Mossgate Relic before 2nd kill -> still in_forest (no premature ready_to_turn_in)
    expect(quest.recordLootCollected('mossgate_ward_seal')).toBe(true);
    expect(quest.getSnapshot().phase).toBe('in_forest');
    expect(quest.getSnapshot().progress.relicCollected).toBe(true);
    expect(quest.canTurnIn()).toBe(false);

    // 5. Defeat second enemy archetype -> transitions to ready_to_turn_in
    expect(quest.recordEnemyKilled('enc_glade_3', 'whisperwood_stalker')).toBe(true);
    expect(quest.getSnapshot().phase).toBe('ready_to_turn_in');
    expect(quest.canTurnIn()).toBe(true);
    expect(quest.getSnapshot().objectiveText).toContain('Return across Old Arch Bridge');

    // 6. Turn in quest to Oakhaven NPC
    expect(quest.completeQuest('npc_warden')).toBe(true);
    expect(quest.getSnapshot().phase).toBe('completed');
    expect(quest.getSnapshot().rewardGranted).toBe(true);
    expect(quest.getSnapshot().objectiveText).toContain('Mossgate Road Secured');
  });

  it('never completes or enables turn-in before both required enemy kills and relic recovery are met', () => {
    const quest = new QuestSystem(2);
    expect(quest.completeQuest('npc_warden')).toBe(false);

    quest.acceptQuest('q_hearth_supplies', 'npc_innkeeper');
    expect(quest.completeQuest('npc_innkeeper')).toBe(false);

    // 2 kills but 0 relic -> cannot turn in
    quest.recordEnemyKilled('enemy_1', 'hollowdeep_skeleton_guard');
    quest.recordEnemyKilled('enemy_2', 'whisperwood_stalker');
    expect(quest.getSnapshot().phase).toBe('in_forest');
    expect(quest.canTurnIn()).toBe(false);
    expect(quest.completeQuest('npc_innkeeper')).toBe(false);

    // Recover relic -> now ready_to_turn_in
    quest.recordLootCollected('mossgate_monolith');
    expect(quest.getSnapshot().phase).toBe('ready_to_turn_in');
    expect(quest.canTurnIn()).toBe(true);
  });

  it('is idempotent on duplicate accept choices, duplicate enemy/loot IDs, and repeated turn-in calls', () => {
    const quest = new QuestSystem(2);
    expect(quest.acceptQuest('q_ruin_iron', 'npc_smith')).toBe(true);
    // Second accept from same or different NPC must not reset progress
    expect(quest.acceptQuest('q_mossgate_patrol', 'npc_warden')).toBe(false);

    // Duplicate kill ID must only count once
    expect(quest.recordEnemyKilled('skeleton_alpha')).toBe(true);
    expect(quest.recordEnemyKilled('skeleton_alpha')).toBe(false);
    expect(quest.getSnapshot().progress.enemiesDefeated).toBe(1);

    // Duplicate loot pickup spam must only count once
    expect(quest.recordLootCollected('loot_mossgate_relic')).toBe(true);
    expect(quest.recordLootCollected('loot_mossgate_relic')).toBe(false);
    expect(quest.hasCollectedLoot('loot_mossgate_relic')).toBe(true);

    // Second distinct enemy kill unlocks turn-in
    expect(quest.recordEnemyKilled('stalker_beta')).toBe(true);
    expect(quest.getSnapshot().phase).toBe('ready_to_turn_in');

    // First turn-in grants reward; second turn-in returns false (no duplicate reward)
    expect(quest.completeQuest('npc_smith')).toBe(true);
    expect(quest.completeQuest('npc_smith')).toBe(false);
    expect(quest.completeQuest('npc_warden')).toBe(false);
    expect(quest.getSnapshot().rewardGranted).toBe(true);
  });

  it('preserves quest progress and collected relic across player death and respawn', () => {
    const quest = new QuestSystem(2);
    quest.acceptQuest();
    quest.recordEnemyKilled('enemy_1');
    quest.recordLootCollected('mossgate_ward_seal');

    quest.onPlayerDefeatedAndRespawned();
    const snap = quest.getSnapshot();
    expect(snap.phase).toBe('in_forest');
    expect(snap.progress.enemiesDefeated).toBe(1);
    expect(snap.progress.relicCollected).toBe(true);
  });

  it('serializes toSaveData and restores cleanly via restoreFromSave, downgrading invalid completed states', () => {
    const original = new QuestSystem(2);
    original.acceptQuest('q_mossgate_patrol', 'npc_warden');
    original.recordEnemyKilled('e1', 'hollowdeep_skeleton_guard');
    original.recordEnemyKilled('e2', 'whisperwood_stalker');
    original.recordLootCollected('loot_mossgate_relic');

    const saved = original.toSaveData();
    expect(saved.id).toBe(CANONICAL_QUEST_ID);
    expect(saved.state).toBe('ready_to_turn_in');

    const restored = new QuestSystem(2);
    restored.restoreFromSave(saved);
    expect(restored.getSnapshot().phase).toBe('ready_to_turn_in');
    expect(restored.canTurnIn()).toBe(true);
    expect(restored.hasCollectedLoot('loot_mossgate_relic')).toBe(true);

    // Tampered save claiming 'completed' with 0 kills must downgrade safely to 'in_forest'
    const tampered = new QuestSystem(2);
    tampered.restoreFromSave({
      id: CANONICAL_QUEST_ID,
      state: 'completed',
      enemiesDefeated: 0,
      relicCollected: false,
      rewardGranted: true,
      collectedLootIds: [],
    });
    expect(tampered.getSnapshot().phase).toBe('in_forest');
    expect(tampered.getSnapshot().rewardGranted).toBe(false);
  });
});
