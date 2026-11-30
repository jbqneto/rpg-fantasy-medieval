# P0-Arch-Review — t16 (Claude Opus 5.5)

Revisão só de leitura, feita no commit `ba529f1` (main). Li: `core/GameEngine.ts` (parcial: wiring de input, load de assets, loop), `combat/CombatContracts.ts`, `combat/CombatSystem.ts`, `player/PlayerController.ts`, `player/RangerModel.ts` (parcial), `player/CharacterAnimator.ts`, `ui/HudTypes.ts`, mais `rendering/CombatVisuals.ts` e `assets/ModelPlacement.ts`, que tocam diretamente os gates.
Não li os testes (`src/__tests__/CombatSystem.test.ts`, `CombatContracts.test.ts`) nem rodei o jogo. Os nomes de bones do GLB do cavaleiro **não foram verificados**.

## Visão geral

A separação central é boa e deve ser preservada:
- `CombatSystem` é lógica pura (sem malhas). A renderização observa `getPresentationState()` / `getSnapshot()`.
- `resolveDamage` / `computeDerivedStats` são funções puras e testáveis.
- O loop tem passo fixo de 60 Hz (`onFixedUpdate`) separado do render (`onRenderUpdate`).

O problema é que **o combate não tem fases nem estado explícito**. Ataque, esquiva e golpe inimigo são timers soltos. É isso que bloqueia P1-03/P1-04.

## Riscos críticos (por prioridade)

### R1 — O ataque aplica dano no instante do clique (P1-03)
`CombatSystem.attack()` (linhas 93–121) desconta stamina **e resolve o hit na mesma chamada**. Não existe windup/active/recovery: `attackCooldown = swingDurationSec` é só um cooldown.
Além disso, `attack()` é chamado do callback de input (`GameEngine.ts:150–156`), **fora do passo fixo**, usando a posição/yaw do player no momento do evento DOM. O hit não é determinístico em relação à simulação.

**Recomendação:** o input só enfileira uma intenção (`requestAttack()`), que é consumida em `fixedUpdate`. Uma máquina de fases `idle → windup → active → recovery` vive no `CombatSystem`, e o teste de arco roda **uma vez ao entrar em `active`** (ou a cada tick de `active`, com um set de "já atingidos"). Os tempos ficam em `WeaponDefinition` (`windupSec`, `activeSec`, `recoverySec`), no lugar de `swingDurationSec`.

### R2 — A esquiva está dividida entre dois donos, com durações diferentes (P1-04)
- Stamina + i-frames ficam em `CombatSystem.dodge()`: `dodgeIFrames = 0.35`.
- O deslocamento fica em `PlayerController.beginDodge()`: `dodgeRemaining = 0.32`, velocidade 15 hardcoded.
- Quem liga os dois é o callback em `GameEngine.ts:157–161`.

Não há exclusão mútua: dá para atacar no meio da esquiva, esquivar no meio do ataque e bloquear atacando.

**Recomendação:** um único estado de ação do player (`idle | attacking(phase) | dodging | blocking | staggered`) no `CombatSystem`, como fonte da verdade, com as regras de cancelamento ali. O `PlayerController` lê `isDodging()` / direção e só faz o movimento. Mantenha a duração em uma constante só.

### R3 — O bloqueio é onidirecional e não tem custo real (P1-04)
- `resolveDamage` diz "directional blocking", mas não recebe direção. Bloqueia por trás também.
- Segurar o bloqueio continua **regenerando** stamina (4/s, linha 136). Não há guard-break: com stamina < 8, `canBlock` vira false em silêncio.
- A regen base está hardcoded (18/s) e ignora `PLAYER_STATS.staminaRegenPerSec` (≈ 24,8).

**Recomendação:** passar ao `resolveDamage` o ângulo entre o atacante e o facing do defensor (um `isBlocking && dot >= cos(arco)` já resolve). Regen = 0 enquanto bloqueia, ou dreno pequeno. Quando a drenagem zerar a stamina → estado `guardBroken` (stagger curto) exposto no snapshot. Atraso de regen após gastar stamina (~0,6 s) é o padrão do gênero e evita spam.

### R4 — A máquina de estados do esqueleto é implícita e frágil (P1-04)
`fixedUpdate` (linhas 147–165) decide por `if/else` entre timers. Problemas:
- O golpe resolve no fim do windup **só com teste de distância**, sem arco/facing. Esquivar para o lado não evita o hit, só os i-frames evitam.
- O yaw do inimigo trava no player instantaneamente durante o windup (rastreamento perfeito; nada de "punir o lado").
- O telegraph visual é `skullMaterial.emissive` (`CombatVisuals.sync`), que pertence ao **modelo procedural**. Quando o GLB do esqueleto está instalado, `proceduralModel.visible = false` → **o telegraph some** e o jogador só tem a animação como aviso. (Não verifiquei em runtime, mas segue do código.)
- O clipe de ataque é escolhido por regex `/attack|melee|swing/` e só toca durante os 0,48 s de windup; ele é cortado para idle/walk quando o hit resolve, então o "impacto" visual não coincide com o dano.
- A visibilidade da morte usa 1,2 s fixo (`deathVisualRemaining`), não a duração do clipe.

**Recomendação:** enum explícito `idle | chase | windup | strike | recovery | stagger | dead`, com duração por estado. O yaw trava ao entrar em `windup`. O hit usa `isMeleeTargetInArc` (já existe) com o facing travado. O presentation state expõe `phase` e `phaseProgress`, e o `CombatVisuals` escolhe o clipe e faz o `timeScale` para casar a duração do clipe com a fase. O telegraph deve ser independente de material (anel no chão / flash no GLB via `traverse`).

### R5 — Escala/pivô do cavaleiro (P1-01)
`fitModelToBounds` (`ModelPlacement.ts`) escala por **altura da AABB** e centraliza X/Z pelo **centro da AABB**:
- Se o GLB vier em T-pose/bind pose ou com a espada/capa no mesh, a AABB fica deslocada e o pivô sai dos pés (o personagem "orbita" ao girar). A altura também inclui elmo/espada → o corpo fica menor que 1,8 m.
- `Box3.setFromObject` em `SkinnedMesh` depende da versão do three (bind pose vs. pose atual). Vale confirmar.
- O `rotationOffsetY` do manifest: não verifiquei se o `AssetManager` aplica.

**Recomendação:** para personagens, centralizar X/Z pela **posição do bone raiz/hips** (ou não centralizar e confiar no root do pack, que geralmente já fica nos pés) e escalar por uma altura medida sem arma. Adicione um teste com GLB fixture, ou um debug overlay (AxesHelper no `group`) para validar.

### R6 — Não existe socket de espada (P1-02)
`WeaponDefinition.attachBoneSocket: 'RightHand'` não é resolvido em lugar nenhum. O "slash" é um mesh solto no mundo (`showSwordSlash`) na altura fixa de y+1,05.

**Recomendação:** no `attachExternalModel`, resolver o bone com `root.getObjectByName()` contra uma lista de aliases (os nomes reais do rig Quaternius precisam ser listados primeiro: dump de `root.traverse` dos bones). Pendure um `Object3D` "WeaponSocket" com offset/rotação por arma e exponha `getWeaponSocketWorldPosition()` para VFX/trail. Se o bone não existir, cair no comportamento atual com `console.warn`, sem quebrar.

### R7 — Animação de ataque × gameplay dessincronizadas (P1-03)
`CharacterAnimator.triggerAttack()` usa `clip.duration` como trava (`attackRemaining`), enquanto o gameplay usa `swingDurationSec = 0.48`. Durante o clipe, `setState` é ignorado → as pernas congelam no clipe de ataque mesmo se o player andar (o movimento não é bloqueado durante o ataque).
A regex `/sword.*attack|attack|slash|swing/` pega o primeiro clipe que bater, e o pack pode ter vários.

**Recomendação:** o animator recebe a fase do `CombatSystem` (e não um trigger fire-and-forget) e ajusta `timeScale = clip.duration / (windup+active+recovery)`. Decida explicitamente: ou trava/reduz o movimento durante o ataque (mais simples, padrão soulslike), ou faz layering upper-body (mascarar tracks por bone; custo maior). Recomendo a primeira para P1. Escolha o clipe pelo nome exato, em uma tabela por pack.

### R8 — Números duplicados / hardcoded (dívida pequena, mas gera bug de balance)
- Heavy attack: `WeaponDefinition.heavyMultiplier` **e** `resolveDamage` (`×1.5`). Se os dois forem aplicados no P1, o dano fica dobrado.
- A armadura do inimigo está `9` hardcoded no `attack()`, mas o arquétipo tem `armorRating: 18`. O dano do esqueleto (22) e a armadura do player (12) também estão hardcoded.
- `ENEMY_MAX_HEALTH = 90` ignora `computeDerivedStats(arquétipo).maxHealth`.

**Recomendação:** o `CombatSystem` lê do `FUTURE_ENEMY_ARCHETYPES[0]` / `STARTER_WEAPONS`. Escolha um único lugar para o multiplicador de heavy.

## Notas menores

- `GameEngine` (635 linhas) orquestra combate + visuais nos callbacks de input. Com a fila de intenções (R1), os callbacks viram uma linha cada e a coordenação sai do engine.
- `CombatHudSnapshot` vive em `CombatSystem.ts` e o `HudTypes` importa de lá: ok. No P1, adicione `attackPhase`, `guardBroken`, `staminaRegenDelayed` e `enemyPhase` para o HUD.
- `CombatSystem` tem um único inimigo embutido (`enemyPosition`, `enemyHealth`…). Para P1 basta, mas extrair um `EnemyState` interno agora (mesmo com 1 instância) custa pouco e evita reescrever depois.
- `resolveDamage` com `Math.max(1, …)` garante 1 de dano mesmo com bloqueio perfeito. Confirmar se é intencional.

## Ordem sugerida para P1

1. **P1-03 primeiro:** fila de intenções + fases do ataque no `CombatSystem` (R1, R8). Testável em unit, sem assets.
2. **P1-04:** estado de ação único do player (R2) + bloqueio direcional/guard break (R3) + FSM do esqueleto (R4). Tudo unit-testável com `isMeleeTargetInArc` / `resolveDamage`.
3. **P1-01/P1-02:** pivô/escala (R5) e socket (R6). Primeiro o dump dos bones do GLB real; precisa de validação visual no browser.
4. **Ligar a animação às fases** (R7) por último, quando os tempos estiverem estáveis.

Cada passo deve vir com testes no padrão de `src/__tests__/CombatSystem.test.ts`, avançando `fixedUpdate` por N ticks e checando a fase e o hit.
