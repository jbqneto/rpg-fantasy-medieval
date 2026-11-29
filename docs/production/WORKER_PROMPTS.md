# Worker prompts — delegação por função (Hydrogen/Herdr)

**Usar apenas o template da tarefa ativa.** Todos os workers leem AGENTS.md, docs/production/TASKS.md e arquivos da área correspondente antes de editar. **Só a lead Hydrogen escreve** docs/production/progress/STATUS.json, JOURNAL.jsonl e DECISIONS.md. Cada worker usa sua própria branch/worktree; entrega commit remoto e handoff, nunca faz merge em main.

## Formulário universal de subtarefa (copiar e preencher)

    ROLE: <engine|world|art|qa|docs>
    TASK: <P0-01...P6-04>
    REQUEST: <texto exato do TASKS.md; não inventar escopo>
    COMPLETED_DEPENDENCIES: <IDs, PRs e SHAs>
    BRANCH / WORKTREE: <novo branch e diretório isolado>
    ALLOWED_FILES: <paths específicos>
    FORBIDDEN_FILES: docs/production/progress/* e demais hotspots
    REFERENCES: docs/visual-references/README.md, ART_DIRECTION.md,
                docs/production/ASSET_SOURCES.md conforme a tarefa
    ACCEPTANCE: <checklist do TASKS.md e ACCEPTANCE.md>
    TEST_COMMANDS: <bun run lint, bun run test, bun run build>
    BROWSER_QA: <qual cena/câmera/colisão/anim testar; GPU real se houver>
    ASSETS: <IDs, LICENSE file, fonte e edição verificados>
    DELIVERABLE: commit SHA remoto, alterações, testes, screenshots/perf reais,
                 riscos, próximo passo. Não alterar arquivos de log globais.

Se uma dependência não estiver concluída, reportar BLOCKED com causa, e não começar código especulativo.

## Engine worker — Codex ou outro modelo forte em TS

Área inicial: src/combat/CombatSystem.ts e CombatContracts.ts, src/rendering/CombatVisuals.ts, src/player/PlayerController.ts, RangerModel.ts, CharacterAnimator.ts, src/physics/PhysicsWorld.ts e testes críticos.

**Instruções extras:** jogo real-time terceira pessoa, não por turno. Preservar a simulação fixa e colisões existentes; separar regras de GPU. Trabalhar em tarefas P1, P3 e P4 individualmente. Não reescrever GameEngine em paralelo com o integrador. Provar ataque/bloqueio/esquiva, morte e respawn com testes de regras e browser QA quando disponível. Sem framework ECS/navmesh novo só porque parece elegante.

## World builder worker — Argon/Hydrogen

Área inicial: src/world/VillageBuilder.ts, CottagePrefab.ts, WorldDecorations.ts, EnvironmentProps.ts e terreno. Para src/config/worldData.ts ou WorldBuilder.ts pedir janela exclusiva à lead porque são arquivos compartilhados.

**Instruções extras:** projetar coordenadas, ruas e clareiras antes de adicionar modelos/colliders. Cidade Oakhaven compacta e transitável, floresta Whisperwood legível e conectada pela ponte existente. Reusar Quaternius licenciado. Preservar taverna e porta E, blacksmith, Highspire e Hollowdeep. Cada adição de edifício/vegetação precisa de screenshot real, navegação manual, escala e impacto de performance.

## Art/asset worker — Argon ou Hydrogen

Área inicial: src/assets/*, src/rendering/LightingSystem.ts, MaterialLibrary.ts e scripts de assets. Preferir alterações pequenas e isoladas para não disputar arquivos com world builder.

**Instruções extras:** conferir ZIP Standard/PRO e licença específica, hash e proveniência. Um asset no Manifest sem GLB real/instanciação não conta. Validar pivô, escala, frente do herói, esqueleto, clips e compressão. Não presumir que animações de rigs diferentes são compatíveis. Manter GLTFLoader/Meshopt e fallback procedural. Não comprar assets, não redistribuir pacotes restritos.

## QA/reviewer worker — Opus/Codex

**Instruções extras:** preferencialmente revisar diff e fazer testes, sem editar os mesmos módulos de quem implementa. Conferir invariantes: caminho mirante→cidade→ponte→floresta, porta da taverna, cena Mossgate, colisores, combat timing, quest/save, integridade de assets, build, FPS e uso de memória. Para cada defeito: arquivos/linhas, severidade, reprodução, evidência. Não afirmar que jogou se só rodou CI. Relatar visual QA ausente como pendência.

## Docs/checkpoint handoff worker — Haiku/Hermes best-free

**Instruções extras:** catalogar sources oficiais, URLs/licenças, roteiros de QA, README e textos de NPC/quest. Não atualizar journal global nem declarar tarefa de gameplay concluída por escrever docs. Registrar propostas com impacto, conteúdo incluído na edição gratuita, licença, origem e paths de integração.

## Resposta obrigatória do worker

    TASK_ID:
    ROLE / MODEL_ALIAS:
    WORKTREE / BRANCH:
    REMOTE_COMMIT_SHA / PR:
    FILES_CHANGED:
    IMPLEMENTED:
    DEPENDENCIES_VALIDATED:
    TESTS_EXECUTED + RESULTS:
    BROWSER_QA (GPU/resolution/preset, ou NOT RUN):
    ASSET_LICENSE_EVIDENCE (ou NOT APPLICABLE):
    KNOWN_LIMITATIONS / BLOCKERS:
    RECOMMENDED_NEXT_TASK:

A lead revisa o handoff, integra e executa o checkpoint com scripts/agents/checkpoint.mjs, depois COMMIT + PUSH de docs/production/progress/.
