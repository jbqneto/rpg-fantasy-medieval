# Backlog executável — IDs estáveis e subtarefas

**Status inicial:** tudo `todo`, ainda não executado por Hydrogen. Após iniciar, o estado **autoritativo** fica em `progress/STATUS.json` e em `progress/JOURNAL.jsonl`. Este arquivo é o inventário dos requisitos, **não** duplicar status manualmente aqui.

**Prioridade:** P0 primeiro; depois estabilizar gameplay P1 e trabalhar P2 sem conflito de arquivos; P3 → P4 → P5 → P6. Prazos são **estimativas não assumidas** — guiar-se por gates, não horas prometidas.

Legenda: **@lead** Hydrogen/orquestrador, **@engine** gameplay/física (Codex), **@world** cidade/floresta, **@art** assets/lighting, **@qa** testes/revisão, **@docs** conteúdo/checkpoints. Os nomes de modelos são alocações propostas, não garantias de disponibilidade.

## P0 — Baseline (gate obrigatório antes de programação nova)

- [ ] **P0-01** @lead — Inspecionar `main` após merge, `git status`, `AGENTS.md`, docs e branch atual; criar branch/PR de implementação; registrar commit SHA, hipótese principal e tarefas. **Aceite:** logs com base SHA e working tree limpo.
- [ ] **P0-02** @art — Executar `bun install`, `bun run assets:bootstrap`; inventariar `installed-packs.json`, animações e pacotes reais. **Aceite:** 18 GLBs se downloads estiverem disponíveis, licença/hash verificados; relatar faltas sem inventar.
- [ ] **P0-03** @qa — Rodar `bun run lint`, `bun run test`, `bun run build`; instalar preview e executar smoke test em navegador com WebGL. **Aceite:** resultados registrados, erro reproduzível se houver falha.
- [ ] **P0-04** @qa — Capturar **7 screenshots reais** na rota mirante → Oakhaven → taverna → ponte → Whisperwood → Mossgate → esqueleto, e medir FPS/frame time/draw calls. **Aceite:** imagens datadas + hardware/resolução/preset + perf JSON/MD, sem números fictícios.
- [ ] **P0-05** @engine — Auditar Rapier/CollisionSystem nos degraus, casas, ponte, água, câmera, porta da taverna e adversário. **Aceite:** lista de bugs priorizados P0/P1 com steps de reprodução, dono.
- [ ] **P0-06** @lead — Revisar visual + playable targets e escolher primeira tarefa por risco. **Aceite:** `STATUS.json`, `JOURNAL.jsonl` e `DECISIONS.md` atualizados, P1 desbloqueada.

## P1 — Personagem, física e combate em tempo real (dependência P0)

- [ ] **P1-01** @engine — Verificar pivô, escala, orientação, rigs/clips e cápsula do cavaleiro real no navegador. **Aceite:** idle/walk/run/jump/dodge sem foot sliding grave, câmera não atravessa malha. Arquivos: `RangerModel`, `CharacterAnimator`, `PlayerController`.
- [ ] **P1-02** @engine — Conectar espada a socket correto e sincronizar windup/active/recovery com animação + alcance do golpe. **Aceite:** 1 hit por ataque, não atinge inimigo atrás/fora do alcance; regra coberta em testes. Arquivos: `CombatSystem`, `CombatVisuals`, `CombatContracts`.
- [ ] **P1-03** @engine — Consolidar block/dodge, invulnerability frames e consumo de stamina; calibrar danos e morte/respawn. **Aceite:** ataques telegrafados, bloqueio/esquiva observáveis e repetíveis; testes críticos.
- [ ] **P1-04** @engine — Enemy state machine simples `idle/patrol/chase/telegraph/attack/hurt/dead/reset`, sem criar framework genérico. **Aceite:** esqueleto não atravessa obstáculos; leash e colisor corretos; autoridade do fixed step preservada.
- [ ] **P1-05** @art — Efeitos econômicos de contato: hit-flash, partículas/áudio e transições de ataque/morte; deixar textura/cor coerentes. **Aceite:** leitura visual boa e GPU sem regressão grave.
- [ ] **P1-06** @qa — Revisão jogável do duelo inicial, câmera, colisões e regressões. **Aceite:** 3 vitórias + 3 mortes/respawns, sem bloqueador crítico, vídeo/capturas de prova.

## P2 — Oakhaven como cidade compacta (P0; contratos de P1 respeitados)

- [ ] **P2-01** @world — Desenhar layout *dentro do mapa atual*: entrada, 3 vias, praça, taverna, ferraria, bairro, saídas; checar rios/colisores/rotas. **Aceite:** diagrama + coordenadas em doc/dados antes de mexer no terreno.
- [ ] **P2-02** @world — Ajustar `CottagePrefab` e módulos Quaternius: bases, paredes, janelas, telhados, fachadas alternativas, sem fendas. **Aceite:** pelo menos 3 tipologias testadas visualmente e preservação dos colliders.
- [ ] **P2-03** @world — Distribuir ~12–20 edifícios e mercado por dados, sem grande refatoração do engine; preservar tavern e blacksmith. **Aceite:** todas as ruas transitáveis e 3 referências visuais aprovadas.
- [ ] **P2-04** @art — Pass de props e micro-histórias: lanternas, barris, carrinhos, canteiros, objetos no trabalho, cerca, desgaste; assets com licença. **Aceite:** composição não obstrui NPCs/passagem, draw calls medidos.
- [ ] **P2-05** @engine — NPCs: 3 personagens com idle/olhar/animação, papel/dados e interação próxima; ligar aos `FUTURE_NPC_ANCHORS`. **Aceite:** conversa inicia/fecha, sem perder input e sem câmara atravessar NPC.
- [ ] **P2-06** @engine — Diálogo curto com escolhas simples (aceitar missão/perguntar/rejeitar), persistência de estado de diálogo não obrigatório por enquanto. **Aceite:** teclado/mouse funcional, UI clara, textos externalizados.
- [ ] **P2-07** @world — Preservar taverna jogável e adicionar **1 interior adicional** pequeno; interações abrem/fecham sem colisão fantasma. **Aceite:** entrar/sair duas vezes, câmera e iluminação aprovadas.
- [ ] **P2-08** @qa — Walkthrough cidade completo + benchmark low/medium/high e screenshots comparados ao baseline. **Aceite:** 0 bloqueios de rota, interações consistentes, medir delta de FPS.

## P3 — Whisperwood e monstros (P1 + P2 base)

- [ ] **P3-01** @world — Trilha, 2–3 clareiras e linha de visão até Mossgate preservando `ROAD_SPLINES`. **Aceite:** mapa e navegação sem waypoint impossível.
- [ ] **P3-02** @art — Vegetação com diversidade, rochas, cogumelos, troncos, ruínas e distância/LOD. **Aceite:** floresta com profundidade e ao menos 2 composições aprovadas; fundo instanciado.
- [ ] **P3-03** @engine — Criar 2º arquétipo de monstro de asset licenciado **ou fallback próprio**, com comportamento/ataque diferente do esqueleto. **Aceite:** rig, HP, ataque, morte e silhueta distintos.
- [ ] **P3-04** @engine — Spawner determinístico de 3–5 encontros, limites, aggro e leash, zona segura da cidade. **Aceite:** sem spawn dentro do jogador/parede, sem acumular inimigos e vazamentos.
- [ ] **P3-05** @engine — Hit, morte, despawn e loot contextual ligado ao mesmo contrato de eventos. **Aceite:** drops coletáveis uma vez e contagem de objetivo correta.
- [ ] **P3-06** @engine — Movimentação de inimigos com avoidance simples e quedas controladas; avaliar necessidade de navegação antes de adotar navmesh. **Aceite:** nenhum atravessando ponte, árvore ou penhasco.
- [ ] **P3-07** @qa — 10 minutos de exploração/combat na floresta e QA de performance. **Aceite:** 2 inimigos diferentes combatidos, sem softlock; vídeo e métricas.

## P4 — Missão completa + save/load (P2 + P3)

- [ ] **P4-01** @lead/@engine — Especificar único questline: obter pedido na cidade, limpar Mossgate, recuperar item, retornar e entregar. **Aceite:** estados/eventos e falhas documentados antes de codar.
- [ ] **P4-02** @engine — Implementar máquina de estados de quest + objetivos de mundo e testes de transição. **Aceite:** quest não conclui antes dos objetivos, reentrada idempotente.
- [ ] **P4-03** @world/@engine — Conectar NPC, pickups, encontros e portão de saída ao mesmo fluxo, sem hardcode na HUD. **Aceite:** início → objetivo → entrega funciona.
- [ ] **P4-04** @engine — Save/load local versionado com dados mínimos (posição segura, HP, quests, loot, settings) e tratamento de schema obsoleto/corrompido. **Aceite:** após refresh/reiniciar navegador, estado válido retorna; teste unitário de migração.
- [ ] **P4-05** @qa — Testar morte, desistência, reload, retornar à cidade e entregar missão mais de uma vez. **Aceite:** sem duplicar recompensa, sem softlock.
- [ ] **P4-06** @docs — Intro e controles suficientes ao jogador, sem tutorial longo. **Aceite:** jogador novo entende o objetivo e finaliza sem consultar código.

## P5 — Acabamento visual, otimização e acessibilidade (após loop completo)

- [ ] **P5-01** @art — Substituir cavaleiro provisório por Universal Base + Fantasy Outfits **se** rig/arquivo licenciado e animações forem validados num protótipo isolado. **Aceite:** nenhuma regressão de movimento/combate; fallback se incompatível.
- [ ] **P5-02** @art — Materiais/terreno PBR com blends coerentes e iluminação dos presets. **Aceite:** antes/depois capturado, leitura melhor e fps aceitável; sem texturas gigantes.
- [ ] **P5-03** @art — Reajustar floresta/arquitetura: módulos, variedade e LOD/culling/instancing. **Aceite:** ausência de pops/flicker obstrutivos, métricas registradas.
- [ ] **P5-04** @engine — Polir impactos, footstep/audio, VFX parcimonioso; não introduzir bloom/SSAO caros sem benchmark. **Aceite:** feedback claro e performance.
- [ ] **P5-05** @qa — Perfil de CPU/GPU, memory leaks, draw calls, shader compile, first load e casos low/medium/high. **Aceite:** relatório com dados, hardware, resolução, taxa de quadros média/p95 e bloqueadores.
- [ ] **P5-06** @world — Revisar as 7 cenas hero shots e a leitura das ruas/caminhos/combates. **Aceite:** screenshots comparativos reais, nada renderizado/gerado simulando gameplay.
- [ ] **P5-07** @qa — UI responsiva legível, acessibilidade básica, atalhos e pausar/resumir. **Aceite:** sem controles presos após diálogos ou pausa.

## P6 — Demo final

- [ ] **P6-01** @qa — Roteiro manual completo da demo (15–30 min) com evidências: cold start, quest, 2 monstros, save/load, recompensa. **Aceite:** sem bugs bloqueadores.
- [ ] **P6-02** @lead — Reexecutar CI + bootstrap, conferir licença de cada novo asset e integridade das referências. **Aceite:** checks verdes.
- [ ] **P6-03** @docs — README: instalação, teclado, screenshot real, limitações conhecidas, roteiro de QA e notas de release. **Aceite:** clone limpo reproduz build e loop.
- [ ] **P6-04** @lead — Revisão final e PR de demo: riscos, métricas, screenshots, backlog de melhorias **fora do MVP**. **Aceite:** usuário pode revisar e fazer merge sem surpresa.

## Template mínimo de atribuição de subtarefa

```text
TASK: P1-02
OWNER: engine-agent (worktree/branch isolados)
DEPENDS_ON: P0-01..P0-06, P1-01
SCOPE: socket da espada + golpe sincronizado
FILES: src/combat/*, src/rendering/CombatVisuals.ts, src/player/*
DO_NOT_TOUCH: WorldBuilder, VillageBuilder, progress/STATUS.json
ACCEPTANCE: um hit/ataque, sem hit atrás/fora de alcance, teste unitário
EVIDENCE: comandos de teste, vídeo/screenshot curto, commit SHA e PR
CHECKPOINT: node scripts/agents/checkpoint.mjs record --task P1-02 --status in_progress --agent engine --note "..."
```

O **orquestrador é o único escritor** de `progress/STATUS.json` e `progress/JOURNAL.jsonl`. Workers enviam resultados e commits para ele. Mais detalhes: [ORCHESTRATION](./ORCHESTRATION.md).
