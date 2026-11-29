# Roadmap — vertical slice jogável com cidade e floresta (ordem de execução)

## Regra fundamental

**Fechar um ciclo jogável por vez.** Não otimizar para "quantidade de agentes, códigos e efeitos". O primeiro alvo é uma experiência completa de **15–30 minutos**: aproximar-se da cidade → falar com NPC → seguir estrada/ponte → combater monstros na floresta → cumprir missão → retornar → salvar/retomar. Preservar o mapa existente. Melhorar a apresentação até uma qualidade comercial *stylized grounded*, sem prometer paridade AAA com Skyrim.

**Planejamento, não status executado.** A documentação inicial está pronta; todas as tarefas abaixo começam **pendentes** até que o Hydrogen execute o diagnóstico e registre evidências em `progress/`.

## Estágios, entregas, dependências e gates

| Fase | Entrega jogável | Pré-requisitos | Gate de saída |
|---|---|---|---|
| **P0 — Diagnóstico e baseline** | Projeto inicializado, assets reais instalados, rotas observadas, QA visual e perfil inicial | nenhum | CI verde + screenshots reais + lista de bugs + benchmark base |
| **P1 — Movimento e combate críveis** | Herói e inimigo corretos, ataque/block/dodge legíveis e sem regressão de física/câmera | P0 | primeiro esqueleto pode ser derrotado e respawn funciona em 3 tentativas |
| **P2 — Oakhaven-Cidade** | Praça, 3 ruas, 12–20 fachadas, NPCs e 2 interiores funcionais | P0, contratos de P1 | cidade percorrida, interações funcionais, asset style consistente |
| **P3 — Whisperwood combate e exploração** | Trilha para floresta, clareiras, 3–5 encontros e **2 arquétipos** | P1, base do P2 | sem clipping, inimigos colidem, combate + morte/loot completos |
| **P4 — Loop de missão e persistência** | Aceitar missão na cidade, viajar, vencer/recolher, regressar, entregar, guardar e carregar | P2, P3 | jornada do começo ao fim + load após reiniciar navegador |
| **P5 — Acabamento visual e performance** | Iluminação PBR, folhagem LOD, VFX/audio e UI com prova antes/depois | P4 | metas de FPS acordadas, sem regressões e screenshots padronizadas |
| **P6 — Empacotamento demo** | Build executável e documentação + checklist final + vídeo curto de prova | P5 | CI e teste manual completo; PR pronto, nenhum bloqueador P0/P1 aberto |

**Execução paralela segura:** P2 (cidade: cenários/NPCs) pode começar após P0 **em paralelo a P1** desde que use worktrees, contratos estáveis e não modifique os mesmos arquivos centrais. P3 só pode ligar novos encontros após estabilizar o modelo de P1. P4 precisa dos fluxos concluídos em P2/P3. P5 tem pequenas melhorias independentes, mas **não deve bloquear P1**.

## Sequência detalhada

- **Sprint vertical 0:** P0-01 → P0-06, criar capturas do estado inicial e medir métricas reais. Se houver bug de renderização atual, corrigir **antes** de expandir assets.
- **Sprint vertical 1:** P1-01…P1-06 e P2-01…P2-03; vídeo curto do combate ao lado de Oakhaven; revisão de UX.
- **Sprint vertical 2:** P2-04…P2-08 e P3-01…P3-05; primeira viagem e combate na floresta.
- **Sprint vertical 3:** P3-06…P3-07 e P4-01…P4-06; missão concluída com save/load.
- **Sprint de polimento:** P5-01…P5-07; não aumentar mapa, otimizar e corrigir.
- **Entrega:** P6-01…P6-04.

## Princípios que evitam overengineering

- **KISS:** uma única versão da cidade, um único questline, poucas classes de inimigo. Não construir ECS/game-engine novo sem prova de necessidade.
- **DRY com critério:** compartilhar gerenciador de assets, modelos de estado e regras de combate; não abstrair diferenças reais de personagem/NPC/inimigo só por terem meshes.
- **Encapsulamento:** física e movimentos no `PlayerController/PhysicsWorld/CollisionSystem`; combate no `CombatSystem`; render em `CombatVisuals`; UI por contratos em `HudTypes`.
- **Alta coesão:** separar cidade, quest e IA por responsabilidade. `GameEngine` apenas orquestra, não acumula lógica.
- **Teste pragmático:** testes unitários para regras críticas (hit/dodge/loot/quest/save), integração e QA para visuais/colisões; não snapshots para cada mudança de cenário.
- **Preservar gameplay existente:** taverna/interiores, velha ponte, mirante, Highspire, cavern e caminhos.
- **Sem PR gigante:** 1–3 tarefas relacionadas por PR; revisar antes do merge; sem push automático à `main`.

## Gestão de produção

- Lista executável com IDs em [TASKS.md](./TASKS.md).
- Tamanho de subtarefa: um agente deve conseguir demonstrar, testar, documentar e commitar sem alterar a arquitetura do projeto inteiro.
- **Gate por tarefa:** `bun run lint && bun run test && bun run build`, integração visual quando apropriada, screenshot/resultado medido, evidência no log e commit/push. Nunca reportar concluído apenas porque "parece funcionar".
- **Persistência:** cada checkpoint vai para `docs/production/progress/JOURNAL.jsonl` e `STATUS.json`; os **commits + push remoto** são o ponto de recuperação após reinício/perda de máquina.
- **Riscos:** incompatibilidade de rigs; casas modulares com buracos; Rapier/heightfield híbrido; performance com GLBs e sombras; indisponibilidade/variação de assets e licenças. Resolver prioritariamente P0/P1 antes de escalar.
- **Bloqueios:** se for inviável entregar uma cena AAA, apresentar trade-off e entregar uma versão jogável comprovada. Não apagar conteúdo ou inventar progresso.

[Escopo](./WORLD_AND_GAMEPLAY.md) · [Tarefas](./TASKS.md) · [Critérios de aceite](./ACCEPTANCE.md) · [Agentes e logs](./ORCHESTRATION.md)
