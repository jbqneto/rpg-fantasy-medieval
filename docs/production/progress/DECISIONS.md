# Decisões (ADR light) — append-only, com revisões registradas

> O orquestrador pode acrescentar novos itens, mas não alterar decisões passadas silenciosamente. Uma decisão revogada ganha outro ID indicando a substituição.

## ADR-001 — Manter motor Three.js/TypeScript (aceita; 2026-11-29)

- **Contexto:** jogo já possui mapa, Rapier, pipeline de GLBs, câmera e combate inicial.
- **Decisão:** evoluir a base existente; evitar migrar para Unity/Unreal ou reescrever engine. Revisitar apenas se evidência concreta impedir vertical slice.
- **Consequência:** investir em cenas densas e medidas de performance, não mundo aberto imenso.

## ADR-002 — Oakhaven vira cidade compacta, mundo permanece (aceita; 2026-11-29)

- **Contexto:** usuário quer *mundo atual + cidade + floresta com monstros*.
- **Decisão:** expandir a vila Oakhaven em bairro/cidade caminhável preservando mirante, ponte, água, castelo, cavernas e Whisperwood. Não criar segundo mapa sem motivo.
- **Consequência:** escopo mínimo 12–20 fachadas, praça/3 ruas, 3 NPCs, 2 interiores e rota para floresta.

## ADR-003 — Vertical slice antes de content explosion (aceita; 2026-11-29)

- **Decisão:** primeiro loop de ~15–30 min: NPC → missão → ponte → monstros → loot → retorno → save/load. 2 arquétipos e 3–5 encontros são suficientes.
- **Justificativa:** qualidade/legibilidade/feedback passam antes de centenas de quests.

## ADR-004 — Família Quaternius, arte stylized grounded (aceita como alvo; 2026-11-29)

- **Decisão:** manter o bootstrap CC0 (18 modelos) enquanto ele funciona; avaliar personagens mais maduros Universal Base + Modular Outfits + Universal Animation Library em sandbox. Não misturar rigs sem retarget e teste.
- **Consequência:** Skyrim representa ambição de composição/atmosfera e não licença para copiar nem promessa de realismo AAA.

## ADR-005 — Orquestração segura por logs persistidos e Git (aceita; 2026-11-29)

- **Decisão:** Hydrogen lidera, Herdr organiza CLIs, worktrees isolam workers e checkpoints em `progress/JOURNAL.jsonl` + `STATUS.json` com **commit/push** após tarefa. Apenas lead escreve estado global.
- **Motivo:** PC reinicia, sessões expiram e múltiplos modelos podem perder contexto; logs sem push não são backup remoto.

## ADR-006 — Física híbrida como dívida controlada (aceita, revisar antes de P3)

- **Contexto:** Rapier e altura/colisão analítica convivem, com etapa fixa.
- **Decisão:** manter enquanto navegabilidade estiver estável; exigir QA manual e testes de regressão antes de criar inimigos dinâmicos/knockback. Só migrar fisica com caso real reproduzível.

## Modelo para novas decisões

```md
## ADR-007 — Título (proposta|aceita|revogada; AAAA-MM-DD)
Contexto:
Opções consideradas:
Decisão:
Evidências:
Impacto e arquivos:
Substitui (se houver):
```

## ADR-007 — Baseline P0 concluída e desbloqueio paralelo P1 + P2 (aceita; 2026-11-29)

- **Contexto:** P0-01..P0-05 concluídas com CI verde (28/28 testes), 18/18 GLBs Quaternius CC0 instalados, 7 screenshots baseline capturadas em `docs/visual-references/screenshots/BASELINE_2026-11-29.md` (62–68.8 FPS em SwiftShader 1280×720; draw calls 44–636, triângulos 218k–270k), auditoria de física/câmera (`t1b-P0-05.md`), revisão arquitetural (`t16-P0-arch-review.md`) e inventário de assets (`t18-P0-assets-inventory.md`).
- **Principais achados P0→P1/P2:**
  1. **Combate (P1-01..P1-04):** ataque resolve no clique DOM fora do fixed step; esquiva dividida entre `CombatSystem` (0.35s) e `PlayerController` (0.32s); bloqueio onidirecional; golpe vertical sem checagem de altura; telegraph do esqueleto some com GLB ativo; `quaternius_sword` instalada mas sem socket `RightHand`; cavaleiro precisa validação de pivô/escala/visibilidade.
  2. **Física/Câmera (P1/P2):** câmera atravessa parede da taverna; pilar de Mossgate trava perseguição do esqueleto; degrau sólido abaixo de autostep bloqueia avanço; parapeitos da ponte e laje de Mossgate precisam ajuste.
  3. **Visual/UI (P2/P5):** telhados de algumas cabanas (`CottagePrefab` / `WorldBuilder`) aparecem abertos/incompletos; legenda `LMB / F Attack...` sobrepõe a barra inferior em 1280×720; `medieval_house_a` referenciada sem arquivo; `pine_tree_alt`/`oak_tree_alt` instaladas mas não conectadas.
- **Decisão:** desbloquear **P1** (worktree `agent/p1-combat` com `t1b` Codex `gpt-6.2-astra`, começando por P1-03 + P1-04 + bugs de combate/física) em paralelo com **P2-01** (design de layout de Oakhaven-Cidade por `t19` Argon em `docs/production/OAKHAVEN_LAYOUT.md`, sem editar `src/` ainda) e revisão de arquitetura/testes por `t16` (Opus 5.5) e `t18` (Haiku 5.5) / `t1c` (Hermes).
- **Evidências:** `docs/visual-references/screenshots/BASELINE_2026-11-29.md` + `.hc-comms/to-t8/{t1b-P0-05,t16-P0-arch-review,t18-P0-assets-inventory}.md`.
