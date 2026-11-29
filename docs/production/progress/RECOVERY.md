# Recuperar trabalho após reinício do PC, sessão Herdr ou limite de tokens

**Fonte de verdade:** `JOURNAL.jsonl` (eventos) + `STATUS.json` (snapshot reconstruível) + Git remoto (commits/push). A conversa do agente e os estados `idle/working` do Herdr **não** são fonte de verdade.

## Passos imediatos (antes de mexer em qualquer arquivo)

```bash
cd /caminho/para/rpg-fantasy-medieval
git status
git worktree list
git branch -vv
git remote -v
git fetch origin --prune
git log --oneline --decorate -n 10
node scripts/agents/checkpoint.mjs recover
node scripts/agents/checkpoint.mjs status
tail -n 15 docs/production/progress/JOURNAL.jsonl
```

1. **Se `git status` mostrar mudanças não commitadas**, preservar arquivos e entender de qual worktree/agente são. **Nunca** executar reset/clean antes de classificar.
2. Ler `docs/production/TASKS.md` para os critérios do `current_task`, `docs/production/ORCHESTRATION.md` para quem pode editar, e `docs/production/progress/DECISIONS.md` para não reabrir decisões sem evidência.
3. Ver `STATUS.json` para **próximo passo e último SHA**, verificar `git cat-file -t <sha>`, se existe no remoto (por exemplo `git branch -r --contains <sha>`). O log `done` sem push e sem CI não é verificável; reclassificar se necessário.
4. Se o último status foi `in_progress`, **inspecionar primeiro o diff/worktree/branch daquele agente**, continuar ou registrar `blocked`. Não duplicar implementação.
5. Se o último evento está incompleto por reboot, `recover` tenta reconstruir tudo até o último evento JSON completo. Se houver linha inválida, fazer backup e inspecionar antes de truncar.
6. Se integração Herdr estava instalada: `herdr integration status`. O Herdr pode restaurar panes e sessões de CLI, mas **não presumir** que ele recuperou todos os tokens ou jobs de background; confirmar git status, diff e CI.
7. Reexecutar `bun install --frozen-lockfile && bun run lint && bun run test && bun run build` no worktree de integração após sincronização. `bun run assets:bootstrap` se os GLBs não existirem (são gitignored).
8. Registrar no journal novo evento `in_progress` ou `blocked` com contexto, *e dar push* antes de retomar programação.

## Comandos de checkpoint

```bash
node scripts/agents/checkpoint.mjs record --task P0-01 --status in_progress --agent hydrogen --note "Retomada após reboot" --next "Examinar diff antes de modificar"
node scripts/agents/checkpoint.mjs record --task P0-01 --status done --agent hydrogen --note "CI validado" --commit abcdef1 --evidence "PR URL, relatório CI" --next "P0-02"
git add docs/production/progress
git commit -m "chore(progress): checkpoint P0-01"
git push
```

**Segurança:** ao registrar logs, **não** incluir chaves de API, tokens, dados sensíveis, caminhos do sistema com segredos, dumps de terminal que contenham credenciais, nem conteúdo privado.

## Prompt resumido de recuperação para o novo Hydrogen

> Leia primeiro AGENTS.md, docs/production/README.md, docs/production/progress/RECOVERY.md e o estado reconstruído com node scripts/agents/checkpoint.mjs recover/status. Inspecione git status, worktrees, últimos commits e journal. Não reimplemente tarefas concluídas nem use o histórico do chat como única referência. Retome apenas a tarefa corrente do TASKS.md com critérios de aceite, registrando checkpoint antes e depois. Se faltar evidência, sinalize bloqueio; não invente status.

[Protocolo completo](../ORCHESTRATION.md) · [Backlog](../TASKS.md)
