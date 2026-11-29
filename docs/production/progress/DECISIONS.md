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
