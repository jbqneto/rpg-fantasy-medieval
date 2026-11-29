# Escopo jogável — mapa atual, Oakhaven como cidade e Whisperwood com monstros

## Decisão de escopo

**Não criar um mundo novo.** Expandir Oakhaven, que já existe, em uma **cidade medieval compacta**; preservar o vale, a rota, castelo e ruínas. Primeira versão completa = um mapa contínuo e uma missão jogável de ~15–30 minutos, com densidade ambiental e sistemas coesos. "Gráficos dignos de Skyrim" é uma **referência de acabamento** e atmosfera, não promessa de paridade AAA, fotogrametria ou mundo com milhares de NPCs.

## Geografia *existente* (fonte: docs/world-design.md / src/config/worldData.ts)

- **Spawn — Oakhaven Approach:** `(-24,54)` próximo do arco do mirante; preservar visão da vila, lago e castelo.
- **Oakhaven:** centro `(-36,22)`; taverna em `(-46,25)`, ferraria `(-20,14)`, praça/mercado. Expandir *dentro de sua área caminhável* e estudar o raio antes de erguer muralhas. Preservar porta `E` da taverna.
- **Old Arch Bridge:** `(7,26)`; travessia jogável, sem loading e sem clipping.
- **Whisperwood:** `(68,24)`; entrada pela estrada, clareiras de combate. **Mossgate Ruins** `(72,16)`; primeira sentinela esqueleto já existe aproximadamente `(86,12)`.
- **Hollowdeep Cavern:** `(100,-18)`; hoje ambiente explorável, **não obrigatório** ao loop MVP além de ser cenário preservado.
- **Highspire Keep:** `(0,-90)`; landmark visual preservado, sem exigir castelo inteiro explorable nesta etapa.
- **Mirror Tarn / Silverbrook / Sunken Watch:** manter a geografia e a navegabilidade já existentes.

## Fio principal de gameplay (do início aos créditos de demonstração)

1. **Spawn** no mirante: controle, câmera, HUD de vida/stamina, um objetivo imediato legível e estrada visível.
2. **Chegar à Oakhaven-Cidade:** caminhar até praça, vida visual com NPCs e props; falar com **guarda/estalajadeiro** para aceitar missão.
3. **Preparação simples:** obter uma arma equipada e uma poção (pode ser entregue por NPC), sem inventário enorme na primeira fase.
4. **Viajar pela ponte para Whisperwood:** nenhum loading; floresta contrasta visualmente com cidade, trilha clara e pelo menos uma área aberta de treino.
5. **Combate real-time:** enfrentar **pelo menos duas famílias de monstros** com IA e silhuetas distintas (primeiro o esqueleto existente, depois um predador/guardião compatível com licenciamento); de 3 a 5 encontros distribuídos com safe-zone cidade. Bloquear/esquivar, receber dano, loot contextual.
6. **Objetivo da missão:** recuperar item de Mossgate ou derrotar um inimigo de elite na clareira. Mensagem clara de progresso; derrotas não quebram a quest.
7. **Voltar à cidade:** entregar missão, recompensa, estado concluído, oportunidade de reiniciar/rejogar, salvar/carregar posição e quest.

## Cidade — conteúdo mínimo e máximo

**Mínimo funcional:** praça, três vias distintas, ~12–20 edifícios/fachadas (maior parte não interativa), 3 NPCs (estalajadeiro/guarda/ferreiro ou eremita), 2 interações com diálogo, 1 taverna e 1 outro interior realmente acessível, portas coerentes, iluminação/detalhes, nenhuma rua bloqueada. **Teto antes do aceite:** não expandir para >25 fachadas ou >3 interiores sem prova de performance e gameplay.

Criar edifícios por dados/instanciamento modular; evitar clonar 20 casas idênticas. Ajustar `VillageBuilder`, `CottagePrefab`, `WorldDecorations` e `worldData.ts`. Não trocar taverna funcional por exterior fechado. Não prometer "cidade AAA" apenas por número de casas.

## Floresta — conteúdo mínimo e máximo

**Mínimo funcional:** entrada reconhecível, trilha contínua, 2–3 clareiras, 3–5 encontros, 2 arquétipos efetivamente distintos, efeitos de acerto/morte, ao menos 1 loot/quest target, marcos para retorno. Mistura de 2–3 espécies/variantes de vegetação, relevo e ruínas existentes. Background continua com `InstancedMesh` e presets de qualidade. Não adicionar dezenas de GLBs únicos ao fundo.

## Combate — regras mínimas

- Terceira pessoa **em tempo real**, sem turnos nem grid, com `WASD`, `Shift`, `Space`, `F`/LMB ataque, `R`/RMB bloquear, `Q` esquiva.
- Ataque precisa de windup/active/recovery, janela de hit e orientação; inimigo precisa de patrulha/aggro, perseguição com colisão, telégrafo de golpe, dano, stagger limitado, morte, drop/despawn e leash/reset.
- Um inimigo esqueleto com protótipo já existe; não começar de zero. Evitar "persegue em linha reta atravessando obstáculos". Primeiro caminho simples/steering robusto; navmesh somente se justificar.
- Inimigos que causam dano devem gerar feedback claro (animação, som, barra/HUD). Bloqueio e esquiva precisam de estados temporais e testes unitários de regras essenciais.
- Morrer: respawn previsível em local seguro, sem perder estado de quest de forma irreversível.

## Gráficos e desempenho — objetivos de *aceite*, não números medidos

- **Meta desktop médio 1080p:** jogável com 60 FPS alvo (16,7 ms/frame médio); olhar p95, travamentos e velocidade de download. Contagem de draw calls e triângulos por cena será **medida no ambiente-alvo**, não adivinhada.
- **Meta laptop integrado low:** 30 FPS alvo com sombras/flores/GLBs limitados pelo preset.
- Material/PBR coerente, iluminação e sombras por preset, nenhum asset quebrado/404, mudanças localizadas e fallback. Fazer primeiro captura de *baseline* (FPS, memória, draw calls, screenshot), depois otimizar contra a medida.
- Não impor pós-processamento caro (SSAO/bloom volumétrico) sem antes/depois e perfil de GPU.
- **Critério humano:** zoom, distância, animação, colisões, leitura dos telegraphs e cidade/ruínas ficam melhores ao jogar, não só em imagem estática.

## Fora do MVP

Multiplayer, procedural infinito, geração de mundo do zero, 10 classes, crafting profundo, economia complexa, navmesh genérico para todos os NPCs, mounts, dezenas de quests, sistemas online e mundo sem loading em escala continental. Guardar ideias futuras no backlog, mas não distrair a vertical slice.

Referências: [mundo existente](../world-design.md), [art bible](../visual-references/ART_DIRECTION.md), [roadmap](./ROADMAP.md), [aceite](./ACCEPTANCE.md).
