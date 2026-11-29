# Protocolo Hydrogen + Herdr — agentes, worktrees, checkpoints e recuperação

## Arquitetura de execução proposta

O **Hydrogen é o lead de execução**, operando dentro do Google Antigravity. **Herdr** serve para hospedar/observar sessões de terminal de agentes como Antigravity CLI, Codex, Claude Code e Hermes; não substituir os arquivos do Git por uma memória de chat. A atribuição abaixo usa os **apelidos de modelos informados pelo proprietário**, que devem ser conferidos na configuração real do gateway/Antigravity. Não inventar comandos de troca de modelo, suportes, sessões ou integração.

| Papel | Tipo de tarefa | Modelo inicial sugerido | Alternativa |
|---|---|---|---|
| **Lead/integração** | decomposição, dependências, escopo, PR/merge, checkpoint, smoke | Gemini 4 Hydrogen + planner Argon/Opus se disponível | melhor modelo de raciocínio configurado |
| **Engine** | Rapier, movimento, combate, quest/save, TS | Codex 6.2 Astra (apelido configurado) | Opus 5.5 / Argon |
| **World/art engineering** | cidade, layout, Three.js GLB/LOD, iluminação | Gemini 4 Argon | Codex / Hydrogen |
| **Architecture/QA reviewer** | revisar arquitetura e riscos; QA manual, regressões | Claude Opus 5.5 | Codex/Argon |
| **Docs/assets/scripts** | pesquisa URLs, tabelas, roteiros de teste, scripts pequenos | Claude Haiku / Hermes best-free | Hydrogen |
| **QA tests** | testes de regras e documentação de falhas | Hydrogen / Codex | Haiku |

**Regras:** conferir via interface quais modelos/CLI realmente existem e quais limites de token/custo foram disponibilizados. Usar modelos caros para decisões/refactors de alto risco, não tarefas repetitivas. Limitar **2 workers de código em paralelo** inicialmente; a lead integra/revisa. Nunca 5 agentes escrevendo simultaneamente `GameEngine.ts` ou `worldData.ts`.

## Herdr: integração validada documentalmente

Docs do projeto: https://herdr.dev/docs/agents/ · https://herdr.dev/docs/integrations/ · https://herdr.dev/docs/agent-automation/

Instalação de integrações **após instalar os CLIs e validar o PATH**:

```bash
herdr integration install antigravity-cli
herdr integration install codex
herdr integration install claude
herdr integration install hermes
herdr integration status
```

A documentação Herdr explica que integrações permitem tentar retomar sessão após reinício do servidor. **Não garanta** retomada da conversa ou arquivos não salvos em reinício do PC; depender de arquivos persistidos, commit e push. `herdr agent wait` reflete estado do agente, **não** conclusão de subagentes/background tasks no Antigravity. Revisar logs e execução concluída.

Referência Antigravity: https://antigravity.google/docs/models — o modo nativo `Orchestrator` pode acoplar planner e Hydrogen. **Herdr** é o multiplexer; são conceitos diferentes. Evitar orquestradores duplicados se um só já atender.

## Git como checkpoint remoto

Após merge desta documentação:

```bash
git fetch origin
git switch main
git pull --ff-only origin main
bun install --frozen-lockfile
bun run assets:bootstrap
bun run lint && bun run test && bun run build
git switch -c feat/eldermere-playable-demo
git push -u origin feat/eldermere-playable-demo
```

Se a branch já existir, usar `git switch feat/eldermere-playable-demo` e `git pull --ff-only`; **não** sobrescrever trabalho de outra sessão.

Para paralelismo real (opcional, quando P0 estabilizar):

```bash
git worktree add -b agent/p1-combat ../eldermere-p1-combat feat/eldermere-playable-demo
git worktree add -b agent/p2-city   ../eldermere-p2-city   feat/eldermere-playable-demo
```

Todos começam de `feat/eldermere-playable-demo` limpo; cada worker tem **diretório, branch e escopo de arquivos diferentes**. Se um worktree/branch já existir após reinício, **inspecionar** `git worktree list`, `git status` e `git branch -vv` antes de criar outro. Revisar diff/CI, integrar 1 branch por vez, resolver conflitos no lead e nunca sobrepor trabalho de outro agente. Sem `git reset --hard`, `git clean -fd`, force push ou merges automáticos na main sem aprovação.

## Protocolo obrigatório de subtarefas

1. Lead lê `AGENTS.md`, `docs/production/README.md`, `ROADMAP.md`, `TASKS.md`, `progress/STATUS.json` e últimos eventos do journal. Faz inventário de mudanças.
2. Seleciona **uma tarefa pronta** (dependências concluídas), entrega ao worker descrição com ID, branch/worktree, arquivos permitidos, DoD, teste e evidência. Registra `in_progress`.
3. Worker altera **apenas arquivos designados**, executa testes relevantes, documenta evidencia real, faz commit pequeno e push de sua branch. Se travar, responde `blocked` com causa/alternativa; nunca marca done.
4. Lead revisa diff, roda CI/testes e browser QA, integra (cherry-pick/rebase ou PR) e registra `done` somente com **commit remoto** e evidência. Marca `verified` após QA (ou evento separado). Commit/push do journal é feito **pela lead, no worktree de orquestração**.
5. Depois de cada tarefa/gate, a lead registra decisão, artefatos, próxima tarefa e **push** do branch para o remoto. Se tokens estiverem baixos, **checkpoint primeiro, nova funcionalidade depois**.
6. Não abrir tarefa paralela em módulos com arquivos conflituosos; se uma integração exigir tocar arquivos compartilhados, serializar o merge e depois avisar workers para sincronizarem.
7. Cada fase encerra com demo funcional, screenshot/registro e CI. Antes de aumentar escopo, avaliar requisitos pendentes e gargalos.

## Pontos de recuperação persistentes

- `docs/production/progress/STATUS.json`: snapshot sintético, gerado por script a partir do journal.
- `docs/production/progress/JOURNAL.jsonl`: eventos *append-only* de estados, tarefas, SHA, testes, evidências e próximo passo.
- `docs/production/progress/DECISIONS.md`: decisões arquiteturais, trade-offs e mudanças de plano.
- `docs/production/progress/RECOVERY.md`: processo exato após reboot ou fim de contexto.
- `scripts/agents/checkpoint.mjs`: registra eventos com `fsync` e refaz snapshot de forma atômica.

```bash
# Começar
node scripts/agents/checkpoint.mjs record --task P0-01 --status in_progress --agent hydrogen --note "Auditoria de base iniciada" --next "Inspecionar a main e registrar SHA"

# Quando há resultado com commit remoto e evidência
node scripts/agents/checkpoint.mjs record --task P0-01 --status done --agent hydrogen --note "Inventário e branch criados" --commit abcdef123 --evidence "git status limpo; PR/link; logs do CI" --next "P0-02"

# Bloqueio e retomada
node scripts/agents/checkpoint.mjs record --task P0-04 --status blocked --agent qa --note "Sem acesso à GPU/WebGL; necessita validação manual" --next "Investigar execução local"
node scripts/agents/checkpoint.mjs status
node scripts/agents/checkpoint.mjs recover
```

Após cada evento, executar `git add docs/production/progress && git commit -m "chore(progress): checkpoint P0-01" && git push` no branch da lead. **Não** confiar em log escrito apenas no PC — um reboot pode preservar o disco, mas falha de disco não. Journal + Git remoto = recuperação.

## Segurança, limites e escalonamento

- Não permitir que agentes instalem extensões/CLIs aleatórios, executem scripts `curl|bash`, comprem assets, usem creds de produção, publiquem builds públicos ou façam merge da `main` sem autorização explícita.
- `bun run assets:bootstrap` baixa binários pinados + hashes verificados; não colocar secrets no journal, screenshot, commit ou prompt.
- Se desempenho cair, escolher reduzir alcance visual/contagem de objetos antes de adotar um novo renderer. Não migrar para Unity/Unreal sem nova decisão do proprietário.
- Três revisões: automatizada (CI), humana/visual (navegador com GPU), revisão de qualidade/licenças (assets).
- Se modelo/CLI sugerido não estiver disponível, registrar limitação e rotear para alternativa; nomes informados podem ser aliases privados.
- Orquestrador **não pode** alegar que a tarefa passou em teste/browsing que não executou.

## Critério de conclusão da orquestração

Uma tarefa só sai de `in_progress` para `done` quando: código/diff e testes verificados, SHA de commit remoto, evidência e próximo passo gravados e publicados. `verified` significa avaliação QA concluída; sem QA humano, marcar `done` e manter o gate visual pendente.

[Backlog](./TASKS.md) · [Prompt pronto](./HYDROGEN_MASTER_PROMPT.md) · [Recuperação](./progress/RECOVERY.md)
