/**
 * Externalized NPC dialogue text. Keep writing here, not in systems or UI.
 * Choice kinds are stable hooks: P4 quest state listens for 'accept'.
 */
export type DialogueChoiceKind = 'accept' | 'ask' | 'farewell';

export interface DialogueChoice {
  id: string;
  kind: DialogueChoiceKind;
  label: string;
  /** NPC line shown after picking; omitted on farewell (closes the dialogue). */
  reply?: string;
  /** Quest offered by an 'accept' choice, for the future quest system. */
  questId?: string;
}

export interface NpcDialogue {
  greeting: string;
  choices: DialogueChoice[];
}

export const NPC_DIALOGUES: Record<string, NpcDialogue> = {
  npc_innkeeper: {
    greeting:
      '"Mind the mud on your boots, traveler. Stew is hot and the ale is honest. You have the look of someone who walks the Mossgate road — would you carry a message for me?"',
    choices: [
      {
        id: 'innkeeper_accept_supplies',
        kind: 'accept',
        label: 'I will carry it.',
        questId: 'q_hearth_supplies',
        reply: '"Bless you. My cellar boy never came back from the ruins with the salt barrels. Find him — or what is left of the barrels — and the Hearth & Stag will remember you."',
      },
      {
        id: 'innkeeper_ask_road',
        kind: 'ask',
        label: 'What is out on the Mossgate road?',
        reply: '"Bones that do not lie still. The warden says they rattle louder each night. Folk stopped trading past the old stones a fortnight ago."',
      },
      { id: 'innkeeper_farewell', kind: 'farewell', label: 'Another time.' },
    ],
  },
  npc_smith: {
    greeting:
      '"That blade of yours has seen use. Bring me iron from the ruins and I will put a proper edge on it."',
    choices: [
      {
        id: 'smith_accept_iron',
        kind: 'accept',
        label: 'Deal. Where do I find the iron?',
        questId: 'q_ruin_iron',
        reply: '"The skeleton guards past Mossgate wear old Eldermere steel. Good metal, poor owners. Bring me three pieces and the edge is yours."',
      },
      {
        id: 'smith_ask_steel',
        kind: 'ask',
        label: 'What makes Eldermere steel special?',
        reply: '"Forged under the keep with water from Highspire Falls. It holds an edge through a winter of use. Nobody alive knows the quench anymore."',
      },
      { id: 'smith_farewell', kind: 'farewell', label: 'Not today.' },
    ],
  },
  npc_warden: {
    greeting:
      '"The Hollowdeep dead walk past the Mossgate stones again. The Watch is stretched thin. Will you clear the road?"',
    choices: [
      {
        id: 'warden_accept_patrol',
        kind: 'accept',
        label: 'I will clear the road.',
        questId: 'q_mossgate_patrol',
        reply: '"Good. Put down the guard at the ruins and report back. Watch their shoulders: they always draw back before the strike."',
      },
      {
        id: 'warden_ask_fight',
        kind: 'ask',
        label: 'How do I fight them?',
        reply: '"Block, or step aside — never trade blows with a corpse. When the ground glows beneath one, its blade is already coming."',
      },
      { id: 'warden_farewell', kind: 'farewell', label: 'I must go.' },
    ],
  },
};

export interface QuestTurnInDialogue {
  greetingReady: string;
  turnInChoiceLabel: string;
  turnInReply: string;
  greetingCompleted: string;
  inProgressReminder: string;
}

export const QUEST_TURN_IN_DIALOGUES: Record<string, QuestTurnInDialogue> = {
  npc_warden: {
    greetingReady:
      '"You carry the Mossgate Rune Shard, and the eastern road is quiet at last. Have you come to report the patrol complete?"',
    turnInChoiceLabel: 'Deliver the Mossgate Relic and complete patrol.',
    turnInReply:
      '"Well fought, traveler. With the sentinel down and the ward shard recovered, Oakhaven can breathe again. Take the Watch\'s blessing and rest your blade."',
    greetingCompleted:
      '"The Mossgate road remains clear thanks to your blade. Oakhaven stands in your debt, Warden-friend."',
    inProgressReminder:
      '"The restless dead still hold the stones east of the bridge. Defeat the creatures along the Whisperwood trail and recover the relic at Mossgate Ruins."',
  },
  npc_innkeeper: {
    greetingReady:
      '"By the Hearth! You made it back from Mossgate with the relic in hand. Shall I pour a round in your honor?"',
    turnInChoiceLabel: 'Hand over the recovered Mossgate findings.',
    turnInReply:
      '"The whole taproom will sing of this tonight! Drink deep and take a hot meal on the house — your vitality is fully restored."',
    greetingCompleted:
      '"Always a warm seat by the fire for the hero of Mossgate. The cellar road is safe once more."',
    inProgressReminder:
      '"The road past Old Arch Bridge is still perilous. Clear the creatures near Mossgate Ruins and bring back word from the old stones."',
  },
  npc_smith: {
    greetingReady:
      '"I know that ring of ancient metal! You cleared the ruins and brought back the relic from Mossgate?"',
    turnInChoiceLabel: 'Present the recovered Eldermere relic.',
    turnInReply:
      '"Finest work I have seen in twenty winters. I have honed your edge and tempered your gear — you are ready for anything in the Vale."',
    greetingCompleted:
      '"That Ironoak blade suits you well. May it never dull on the trails of Eldermere."',
    inProgressReminder:
      '"Head east across Old Arch Bridge into Whisperwood. Defeat the guards near Mossgate Ruins and claim the relic before returning."',
  },
};
