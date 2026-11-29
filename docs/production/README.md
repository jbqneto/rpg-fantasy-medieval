# RPG production hub — Vale of Eldermere

**Abrir primeiro após fazer merge.** Este pacote não muda a mecânica do jogo; ele cria referências, plano executável, protocolos e checkpoints para que Hydrogen + Herdr conduzam o desenvolvimento do MVP jogável sem perder contexto.

## 80/20 — ordem de leitura

1. **[Prompt mestre Hydrogen](./HYDROGEN_MASTER_PROMPT.md):** cole no Hydrogen e permita que ele leia os arquivos locais.
2. **[Backlog com IDs e subtarefas](./TASKS.md)** + **[roadmap com gates](./ROADMAP.md):** o que fazer primeiro, dependências, critérios de parada.
3. **[Mundo e loop jogável](./WORLD_AND_GAMEPLAY.md):** mapa atual, Oakhaven ampliada, floresta e 2 tipos de monstro.
4. **[Galeria visual](../visual-references/README.md)** e **[art direction](../visual-references/ART_DIRECTION.md)**; [fontes oficiais e licenças](./ASSET_SOURCES.md).
5. **[Orquestração/Herdr](./ORCHESTRATION.md)** e [checkpoints/recuperação](./progress/RECOVERY.md).
6. **[Critérios de aceite](./ACCEPTANCE.md)**: só marcar concluído com build + browser QA + evidência.

## Estado atual (confirmado em 29/11/2026 na main)

- PR #1 (hardening + protótipo de combate) e PR #2 (vertical slice visual Quaternius) **já foram mesclados**.
- Runtime: Three.js + TS estrito + Vite + Rapier 3D; mundo procedural original com mirante, Oakhaven, ponte, Whisperwood, Highspire e Hollowdeep.
- Controles em tempo real e protótipo de **um** esqueleto perto de (86,12).
- Bootstrap `bun run assets:bootstrap` instala **18 GLBs CC0 pinados** localmente; assets não estão versionados e podem não existir no PC até executar o comando.
- Documentação/CI **não comprovam** que a cidade tenha 3 NPCs, missão/salvamento ou dois monstros: **isso é trabalho futuro**.
- QA visual real e benchmarking de GPU ainda são pendências; sem inventar FPS nem paridade AAA.

## Primeira execução do Hydrogen após merge

```bash
git fetch origin
git switch main
git pull --ff-only origin main
bun install --frozen-lockfile
bun run assets:bootstrap
bun run lint && bun run test && bun run build
node scripts/agents/checkpoint.mjs status
```

**Atenção:** no primeiro bootstrap os downloads estão condicionados à disponibilidade dos espelhos de origem. Se falhar, registrar bloqueio com a mensagem real e manter fallback procedural.

Ao iniciar implementação, criar uma branch própria de execução (`feat/eldermere-playable-demo`) e publicar checkpoints. Não usar o branch de documentação para funcionalidades.

## Navegação completa

| Arquivo | Finalidade |
|---|---|
| [AGENTS.md](../../AGENTS.md) | regras automáticas para CLIs e agentes |
| [HYDROGEN_MASTER_PROMPT.md](./HYDROGEN_MASTER_PROMPT.md) | prompt principal detalhado para colar |
| [WORKER_PROMPTS.md](./WORKER_PROMPTS.md) | tarefas por papel e mensagens de delegação |
| [TASKS.md](./TASKS.md) | todos os IDs de tarefas, deps e DoD |
| [ROADMAP.md](./ROADMAP.md) | fases/gates/prioridade |
| [WORLD_AND_GAMEPLAY.md](./WORLD_AND_GAMEPLAY.md) | escopo de cidade, floresta, monstros e quest |
| [ACCEPTANCE.md](./ACCEPTANCE.md) | testes manuais e automatizados |
| [ASSET_SOURCES.md](./ASSET_SOURCES.md) | URLs oficiais, IDs instalados, licenças |
| [visual-references](../visual-references/README.md) | imagens de referência e art direction |
| [ORCHESTRATION.md](./ORCHESTRATION.md) | Herdr, modelos, worktrees, logs |
| [progress/STATUS.json](./progress/STATUS.json) | snapshot da fase e próxima tarefa |
| [progress/JOURNAL.jsonl](./progress/JOURNAL.jsonl) | eventos duráveis append-only |
| [progress/DECISIONS.md](./progress/DECISIONS.md) | decisões e mudanças de plano |
| [progress/RECOVERY.md](./progress/RECOVERY.md) | retomada após crash/tokens |
| [scripts/agents/checkpoint.mjs](../../scripts/agents/checkpoint.mjs) | utilitário de checkpoint |

## Critério de entrega do MVP

Começar no mirante → entrar em cidade com 3 NPCs e 2 interiores → aceitar missão → atravessar ponte → lutar contra **dois** tipos de monstro na floresta → recuperar objetivo → retornar à cidade → entregar missão → salvar e recarregar com estado correto, com desempenho e qualidade visual medidos.

Este é o escopo fechado. Melhorias adicionais entram num backlog posterior.
