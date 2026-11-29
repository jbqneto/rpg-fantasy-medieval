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
