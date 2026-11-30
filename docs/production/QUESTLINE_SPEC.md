# Especificação da Questline Única e Contratos de Eventos (`P4-01`)

> **Tarefa:** `P4-01` (@lead / @engine / @world)  
> **Branch / Worktree:** `agent/p2-city` (`/home/jbqneto/Documentos/development/projects/games/eldermere-p2-city`)  
> **Fontes Alinhadas:** `src/config/dialogues.ts`, `src/config/worldData.ts` (`WHISPERWOOD_CLEARINGS`, `FUTURE_NPC_ANCHORS`, `INTERACTABLES`), `src/world/NpcSystem.ts`, `src/core/EventBus.ts`, `src/combat/CombatContracts.ts`, `docs/production/WORLD_AND_GAMEPLAY.md` e `docs/production/ACCEPTANCE.md` (Gate D).

---

## 1. Visão Geral da Missão Única da Vertical Slice

Para manter **KISS, alta coesão e zero explosão de escopo** (conforme `ADR-003` e `WORLD_AND_GAMEPLAY.md`), a demo jogável de 15–30 minutos concentra-se em **uma única questline principal determinística** que unifica os 3 NPCs de Oakhaven-Cidade (`NPC_DIALOGUES` em `src/config/dialogues.ts`) e as 3 clareiras de Whisperwood (`WHISPERWOOD_CLEARINGS` em `src/config/worldData.ts`):

- **ID Canônico da Questline:** `q_mossgate_patrol` (*"Shadows Over Mossgate"*)
- **Gatilhos de Aceite em Oakhaven (`accept` choices em `src/config/dialogues.ts`):**
  - Qualquer escolha `kind: 'accept'` nos 3 NPCs da cidade inicia ou converge para a mesma jornada cidade → floresta → ruínas → cidade:
    1. **Warden Elise Marrow (`npc_warden` em `-28.2, 33.8`):** `warden_accept_patrol` (`questId: 'q_mossgate_patrol'`) — *limpar a estrada de Mossgate e abater a guarda inquieta*.
    2. **Bryn Ashworth (`npc_innkeeper` em `-40.5, 22.8`):** `innkeeper_accept_supplies` (`questId: 'q_hearth_supplies'`) — *recuperar a relíquia/suprimentos perdidos junto ao monólito de Mossgate*.
    3. **Garrick Ironoak (`npc_smith` em `-19.2, 17.5`):** `smith_accept_iron` (`questId: 'q_ruin_iron'`) — *recolher aço antigo de Eldermere dos guardas caídos além de Mossgate*.
  - **Regra de Convergência (`normalizeQuestId`):** Para que o jogador nunca fique preso caso converse primeiro com o Estalajadeiro, Ferreiro ou Capitã da Guarda, aceitar qualquer um dos três pedidos (`q_mossgate_patrol`, `q_hearth_supplies` ou `q_ruin_iron`) ativa a máquina de estados da missão principal `q_mossgate_patrol` (registrando o `acceptedByNpcId` para flavor text, mas permitindo entrega final à **Warden Elise Marrow** ou ao NPC de origem).

---

## 2. Fluxo Espacial e Objetivos de Mundo

| Etapa | Fase / Estado | Local / Coordenadas | Ação do Jogador | Condição de Transição |
|---:|---|---|---|---|
| **0** | `not_started` | Mirante `(-24, 54)` → Oakhaven `(-36, 22)` | Descer a `overlook_path` (Via 1) até Oakhaven e falar com Warden Elise Marrow `(-28.2, 33.8)`, Bryn Ashworth `(-40.5, 22.8)` ou Garrick Ironoak `(-19.2, 17.5)`. | Escolher opção `kind: 'accept'` no diálogo (`dialogueChoice`). |
| **1** | `accepted` | Oakhaven → Old Arch Bridge `(7, 26)` → Whisperwood Entry Glade `(52, 20)` | Cruzar a ponte sobre o Silverbrook e entrar na 1ª clareira de Whisperwood (`west_edge_glade` em `52, 20`, raio `10.5 m`). | Entrar na região `whisperwood` / `west_edge_glade` **ou** engajar o 1º encontro na floresta. |
| **2** | `in_forest` | Clareiras de Whisperwood: `west_edge_glade` `(52, 20)`, `elder_oak_ring` `(64, 18)` e `hollowdeep_sentinel_glade` `(84, 8)` | Enfrentar e derrotar **pelo menos 2 encontros / 2 arquétipos distintos** (`hollowdeep_skeleton_guard` + 2º arquétipo de `P3-03`) e coletar o drop/loot contextual (`eldershard_steel` / `mossgate_ward_seal`). | `enemiesDefeated >= 2` (incluindo o guardião de Mossgate/Sentinel Glade) **e** `relicCollected === true` (via drop ou interação com `mossgate_monolith` em `72, 16`). |
| **3** | `ready_to_turn_in` | Mossgate Ruins `(72, 16)` → Old Arch Bridge `(7, 26)` → Oakhaven `(-36, 22)` | Retornar vivo pela trilha da floresta e ponte até Oakhaven e falar com **Warden Elise Marrow** (`npc_warden`) ou o NPC que deu a missão. | Ativar diálogo com o NPC em Oakhaven quando o estado for `ready_to_turn_in`. |
| **4** | `completed` | Oakhaven-Cidade `(-36, 22)` | Receber recompensa única (restauração completa de HP/Stamina + bônus permanente ou insígnia `warden_commendation` no snapshot/save). | Estado terminal idempotente (`rewardGranted = true`). |

---

## 3. Máquina de Estados Determinística (`QuestStateMachine`)

```mermaid
stateDiagram-v2
  [*] --> not_started
  not_started --> accepted : dialogueChoice (kind == 'accept')
  accepted --> in_forest : regionEntered ('whisperwood' | 'mossgate_ruins') OR enemyKilled
  in_forest --> ready_to_turn_in : objectivesMet (kills >= requiredKills && relicCollected)
  accepted --> ready_to_turn_in : objectivesMet (caso complete direto sem banner prévio)
  ready_to_turn_in --> completed : dialogueTurnIn (talk to Oakhaven NPC)
  completed --> completed : idempotent re-entry (0 duplicate rewards)
```

### Estrutura de Dados do Estado da Quest (`QuestStateSnapshot`)

```ts
export type QuestPhase =
  | 'not_started'
  | 'accepted'
  | 'in_forest'
  | 'ready_to_turn_in'
  | 'completed';

export interface QuestObjectiveProgress {
  /** Total de inimigos derrotados em Whisperwood / Mossgate desde o início ou progresso atual. */
  enemiesDefeated: number;
  /** Meta mínima de abates para limpar a estrada (padrão: 2, cobrindo os 2 arquétipos). */
  requiredEnemies: number;
  /** Arquetipos únicos derrotados (ex.: ['hollowdeep_skeleton_guard', 'whisperwood_stalker']). */
  defeatedArchetypes: string[];
  /** Se o item/relíquia de Mossgate (loot ou monólito em 72, 16) foi recuperado. */
  relicCollected: boolean;
}

export interface QuestStateSnapshot {
  questId: 'q_mossgate_patrol';
  title: string;
  phase: QuestPhase;
  acceptedFromNpcId: string | null;
  objectiveText: string;
  progress: QuestObjectiveProgress;
  rewardGranted: boolean;
}
```

### Textos de Objetivo Legíveis na HUD (`objectiveText` por Fase)

| Fase (`QuestPhase`) | `objectiveText` exibido na HUD (inclusive após Pause/Resume e Reload) |
|---|---|
| `not_started` | `"Speak with Warden Elise Marrow or the townsfolk in Oakhaven Square"` |
| `accepted` | `"Cross Old Arch Bridge into Whisperwood and reach Mossgate Ruins"` |
| `in_forest` | `"Clear the Whisperwood road (${enemiesDefeated}/${requiredEnemies}) and recover the Mossgate Relic (${relicCollected ? 1 : 0}/1)"` |
| `ready_to_turn_in` | `"Return across Old Arch Bridge to Oakhaven and report to Warden Elise Marrow"` |
| `completed` | `"Mossgate Road Secured — Oakhaven is safe"` |

---

## 4. Contratos de Eventos no `WorldEventBus` (`src/core/EventBus.ts`)

Para manter baixo acoplamento entre `NpcSystem`, `CombatSystem`, `InteractionSystem`, `QuestSystem` e `HudOverlay`, o `WorldEvents` em `src/core/EventBus.ts` deve estender os eventos atuais com 4 payloads tipados:

```ts
export interface WorldEvents {
  // Eventos existentes preservados:
  regionEntered: { region: RegionDefinition; previousId: string | null };
  interactableFocused: { interactable: InteractableDefinition | null };
  interactableActivated: { interactable: InteractableDefinition };
  playerCollision: { intensity: number; normalX: number; normalZ: number };
  playerLanded: { impactSpeed: number; surface: string };

  // Novos contratos de eventos para P3/P4:
  dialogueChoice: {
    npcId: string;
    choiceId: string;
    kind: 'accept' | 'ask' | 'farewell';
    questId?: string;
  };
  enemyKilled: {
    encounterId: string;
    archetypeId: string;
    x: number;
    z: number;
  };
  lootCollected: {
    lootId: string;
    itemId: string;
    label: string;
    sourceEncounterId?: string;
  };
  questUpdated: {
    quest: QuestStateSnapshot;
    previousPhase: QuestPhase;
  };
}
```

---

## 5. Regras de Falha, Morte, Respawn, Save/Load e Idempotência (Gate D)

1. **Proibição de Conclusão Prematura:**
   - A transição para `ready_to_turn_in` **só ocorre** quando `progress.enemiesDefeated >= progress.requiredEnemies` **E** `progress.relicCollected === true`.
   - Conversar com o NPC em Oakhaven durante `accepted` ou `in_forest` exibe uma linha de lembrete do objetivo pendente e **nunca** transiciona para `completed`.

2. **Comportamento em Caso de Morte e Respawn do Jogador (`playerDefeated` / `resetAfterDefeat`):**
   - Quando o jogador morre em Whisperwood ou Mossgate:
     - O jogador reaparece em posição segura (Mirante `(-24, 54)` ou entrada segura de Oakhaven) com HP e Stamina restaurados.
     - **A fase da missão (`phase`) e itens de quest já coletados (`relicCollected`, `defeatedArchetypes`) NÃO são perdidos nem corrompidos.**
     - Encontros ainda vivos na floresta resetam para suas posições de spawn/leash (`CombatSystem.resetAfterDefeat`), permitindo que o jogador retorne imediatamente à floresta e conclua os objetivos restantes sem softlock.

3. **Coleta Única de Loot e Interação com o Monólito de Mossgate (`idempotency`):**
   - Cada drop contextual (`lootId`) possui flag `collected: boolean` (ou remoção do registro ativo após coleta). Pressionar `E` repetidamente (spam de interação) sobre um drop ou sobre o `mossgate_monolith` `(72, 16)` emite `lootCollected` **no máximo uma vez**.
   - Caso o jogador interaja com o `mossgate_monolith` `(72, 16)` após derrotar o guardião de Mossgate (ou colete o drop do guardião), `relicCollected` passa para `true` de forma idempotente.

4. **Entrega Única e Proteção contra Duplicação de Recompensa (`rewardGranted`):**
   - Ao entregar a missão em `ready_to_turn_in`, a máquina de estados verifica:
     ```ts
     if (this.state.phase !== 'ready_to_turn_in' || this.state.rewardGranted) {
       return false; // Nenhuma recompensa duplicada
     }
     this.state.phase = 'completed';
     this.state.rewardGranted = true;
     ```
   - Qualquer interação subsequente com `npc_warden`, `npc_innkeeper` ou `npc_smith` após `completed` exibe o diálogo de agradecimento pós-missão e mantém `rewardGranted = true` sem conceder bônus/itens adicionais.

5. **Persistência Versionada (`SaveSystem` — `P4-04`):**
   - O schema de save local (`localStorage` key `eldermere_save_v1`) armazena:
     - `version: 1`
     - `playerPosition: { x, y, z, facingYaw }` (sempre clampeada para fora de colisores e em zona segura caso salva durante combate)
     - `playerHealth: number`, `playerStamina: number`
     - `quest: QuestStateSnapshot`
     - `collectedLootIds: string[]`
   - Se o payload salvo tiver `version !== 1`, JSON inválido ou coordenadas fora de `WORLD_CONFIG.PLAYABLE_RADIUS`, o carregador descarta o save corrompido com aviso seguro e inicializa o estado padrão sem quebrar o boot.

---

## 6. Casos de Teste Unitários Obrigatórios para `P4-02` e `P4-04`

1. `does not advance to ready_to_turn_in or completed before both kill count and relic objective are satisfied`
2. `transitions not_started -> accepted -> in_forest -> ready_to_turn_in -> completed in strict order`
3. `preserves quest phase and collected relic across player death and respawn`
4. `is idempotent on duplicate accept choices, duplicate loot pickups, and repeated turn-in interactions (rewardGranted once)`
5. `restores valid quest state from versioned save and falls back cleanly on corrupted or outdated schema`
