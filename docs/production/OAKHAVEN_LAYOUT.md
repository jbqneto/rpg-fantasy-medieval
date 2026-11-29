# Layout de Oakhaven-Cidade e Diagnóstico Modular (P2-01)

> **Tarefa:** `P2-01` (@world)  
> **Branch / Worktree:** `agent/p2-city` (`/home/jbqneto/Documentos/development/projects/games/eldermere-p2-city`)  
> **Escopo:** Desenho espacial de Oakhaven-Cidade dentro da topologia analítica existente (`src/world/Terrain.ts`, `src/config/worldData.ts`), garantindo 3 vias navegáveis, praça central com mercado, **18 estruturas/fachadas** (incluindo Taverna preservada, Ferraria preservada, **2º interior acessível** e 4 bancas de mercado), posições exatas dos **3 NPCs de Oakhaven** (`FUTURE_NPC_ANCHORS`), props de micro-histórias sem obstruir rotas nem cruzar o rio Silverbrook, e diagnóstico técnico dos telhados abertos/ocos em `CottagePrefab.ts` / `WorldBuilder.ts` para correção em `P2-02`.

---

## 1. Restrições Topográficas e Limites Seguros do Mapa Atual

Todas as coordenadas foram aferidas diretamente contra o heightfield analítico de `src/world/Terrain.ts`:

- **Terraço de Oakhaven (`getTerrainHeight`):** centrado em `(-36, 22)` com elevação suave entre `y = 2.95 m` e `y = 3.75 m` e normal vertical (`normY >= 0.97`).
- **Mirante de Spawn (`Oakhaven Approach`):** `(-24, 54)` a `y = 8.40 m`, passando pelo arco de pedra em `(-20.5, 44.5)` e descendo pela spline `overlook_path` até `(-31, 24)` / `(-34, 18)`.
- **Canal do Rio Silverbrook (`RIVER_POINTS`):** corre de `(5, 4)` → `(7, 16)` → `(7, 26)` (sob a **Old Arch Bridge**) → `(4, 42)`. Para manter margem seca (`y > 1.5 m` e `riverDist > 16 m`), nenhuma edificação da cidade pode ultrapassar **`x > -8.0`**.
- **Costa Sul do Lago Mirror Tarn:** bacia centrada em `(0, -18)`. Na faixa `x ∈ [-56, -24]`, a margem seca segura exige **`z >= 1.5`**.
- **Fazenda de Oakhaven (`buildVillageFarm`):** preservada em `(-35.5, 42.0)` (canteiros de trigo e fardos de feno entre `x ∈ [-41.5, -30.5]`, `z ∈ [39.5, 44.5]`).

---

## 2. Diagrama Espacial e 3 Vias Distintas de Oakhaven-Cidade

```mermaid
flowchart TD
  Spawn["Mirante de Spawn (-24, 54)\nArco do Mirante (-20.5, 44.5)"] --> Via1["VIA 1: Caminho do Mirante (Sul -> Praça)\noverlook_path: (-20,44) -> (-24,34) -> (-31,24)"]
  Via1 --> Guardhouse["2º Interior Acessível: Posto da Guarda / Boticário\nwarden_barracks_interior (-31.5, 36.0)"]
  Via1 --> Square["PRAÇA CENTRAL DE OAKHAVEN (-36, 22)\nFogueira (-34, 25.5) + Quadro de Avisos (-39.2, 21.8)\n4 Bancas de Mercado"]
  Square --> Tavern["1º Interior Acessível: The Hearth & Stag Tavern\nhearth_and_stag_tavern (-46.0, 25.0) | Porta E (-41.2, 25.3)"]
  Square --> Via2["VIA 2: Rua da Ponte e Distrito da Forja (Oeste -> Leste)\nbridge_road: (-46,22) -> (-34,20) -> (-22,22) -> (-10,25)"]
  Via2 --> Blacksmith["Ironoak Blacksmith (Preservada)\nironoak_blacksmith (-20.0, 14.0) | Bigorna (-20.5, 18.2)"]
  Via2 --> Bridge["Old Arch Bridge (7, 26)\nSaída livre para Whisperwood (68, 24)"]
  Square --> Via3["VIA 3: Trilha Norte e Bairro dos Artesãos\nwest_watch_path: (-35,16) -> (-39,4) -> (-42,-10)"]
  Via3 --> Sunken["Saída Norte para Sunken Watch (-36, -26)"]
```

### As 3 Vias Reconhecíveis e Navegáveis

1. **Via 1 — Caminho do Mirante e Portão Sul (`overlook_path`):**
   - Conecta o arco do Mirante `(-20.5, 44.5)` à Praça Central `(-34, 18)`.
   - Flanqueada a leste pela Guarita do Mirante (`watch_gatehouse_south` em `-13.0, 45.0`) e a oeste pelo **2º Interior Acessível** (`warden_barracks_interior` em `-31.5, 36.0`), mantendo a linha de visão desobstruída do Mirante para o lago e Highspire Keep.
2. **Via 2 — Rua Principal da Ponte e Distrito da Forja (`bridge_road`):**
   - Eixo Leste–Oeste de calçamento (`cobble`, largura `4.6 m`) ligando a fachada da Taverna `(-46, 25)` e a Praça Central `(-36, 22)` à Ferraria `(-20, 14)`, Tanoaria `(-11, 16.5)` e **Old Arch Bridge** `(7, 26)`.
   - Corredor central de `>= 6.0 m` livres entre colisores nos dois lados da via.
3. **Via 3 — Trilha Norte e Arco dos Artesãos (`west_watch_path`):**
   - Parte do norte da Praça `(-35, 16)` passando entre o Bairro Oeste de Artesãos (`x ≈ -55`) e as cabanas da margem norte (`z ≈ 2.0 a 5.5`) rumo a **Sunken Watch** `(-36, -26)`.

---

## 3. Inventário de Edifícios e Fachadas (18 Estruturas: 14 Edifícios + 4 Bancas)

Todas as 18 posições foram verificadas geometricamente com **0 sobreposições de footprint**, `normY >= 0.97`, `y >= 2.23 m` (acima do nível da água `0.0 m`) e distância segura do rio Silverbrook (`riverDist >= 16.9 m`).

| # | ID (`BuildingPlacement.id`) | Tipologia / Variante | Status | Coordenadas `(x, z)` | `y` (m) | `rotationY` (rad) | Footprint `(L × P)` | Via / Função |
|---:|---|---|---|---:|---:|---:|---|---|
| 1 | `hearth_and_stag_tavern` | `tavern` (1º Interior + Porta `E`) | Preservado | `(-46.0, 25.0)` | `3.63` | `1.51` (`0.48π`) | `11.2 × 8.4 m` | Praça Oeste — Taverna explorável |
| 2 | `ironoak_blacksmith` | `blacksmith` (Forja aberta + Bigorna) | Preservado | `(-20.0, 14.0)` | `3.23` | `2.89` (`0.92π`) | `8.2 × 6.4 m` | Via 2 Norte — Ferraria Ironoak |
| 3 | `warden_barracks_interior` | `cottage_slate` (**2º Interior Acessível**) | **Novo (P2-07)** | `(-31.5, 36.0)` | `3.58` | `0.92` (`0.29π`) | `7.8 × 6.2 m` | Via 1 Oeste — Posto da Guarda / Boticário com porta `E` |
| 4 | `watch_gatehouse_south` | `cottage_slate` (Variante A: Guarnição) | **Novo (P2-03)** | `(-13.0, 45.0)` | `3.49` | `-2.05` (`-0.65π`) | `7.4 × 5.8 m` | Via 1 Leste — Casa de vigia abaixo do arco |
| 5 | `cottage_south_west` | `cottage_thatch` (Variante B: Colmo) | Preservado | `(-50.0, 38.0)` | `3.45` | `2.04` (`0.65π`) | `6.6 × 5.4 m` | Via 1 Sudoeste — Casa da fazenda |
| 6 | `weaver_cottage_south` | `cottage_slate` (Variante C: Empena) | **Novo (P2-03)** | `(-57.5, 29.5)` | `3.55` | `1.70` (`0.54π`) | `7.4 × 5.8 m` | Bairro Sudoeste — Tecelão |
| 7 | `carpenter_cottage_west` | `cottage_thatch` (Variante B: Colmo) | **Novo (P2-03)** | `(-56.5, 18.0)` | `3.75` | `1.45` (`0.46π`) | `6.6 × 5.4 m` | Via 3 Oeste — Carpintaria |
| 8 | `cottage_north_west` | `cottage_slate` (Variante A: Ardósia) | Preservado | `(-54.0, 9.0)` | `3.57` | `1.01` (`0.32π`) | `7.4 × 5.8 m` | Via 3 Noroeste — Moradia |
| 9 | `chandler_cottage_north` | `cottage_thatch` (Variante C: Empena) | **Novo (P2-03)** | `(-46.5, 2.5)` | `3.11` | `0.78` (`0.25π`) | `6.6 × 5.4 m` | Via 3 Norte — Velaria / Armazém |
| 10 | `cottage_north` | `cottage_thatch` (Variante B: Colmo) | Ajustado (`x:-34`) | `(-34.0, 2.0)` | `2.99` | `0.25` (`0.08π`) | `6.6 × 5.4 m` | Via 3 Norte — Libera eixo `(-39, 4)` da trilha |
| 11 | `baker_cottage_north` | `cottage_slate` (Variante A: Ardósia) | **Novo (P2-03)** | `(-26.0, 5.5)` | `3.33` | `-0.35` (`-0.11π`) | `7.4 × 5.8 m` | Via 3 Nordeste — Padaria da vila |
| 12 | `cooper_workshop_east` | `cottage_thatch` (Variante B: Colmo) | **Novo (P2-03)** | `(-11.0, 16.5)` | `2.23` | `2.95` (`0.94π`) | `6.6 × 5.4 m` | Via 2 Leste — Tanoaria antes da ponte |
| 13 | `apothecary_cottage_east` | `cottage_thatch` (Variante C: Empena) | **Novo (P2-03)** | `(-22.5, 36.5)` | `3.57` | `-2.65` (`-0.84π`) | `6.6 × 5.4 m` | Via 2 Sul — Ervanaria da encruzilhada |
| 14 | `cottage_south_east` | `cottage_slate` (Variante A: Ardósia) | Preservado | `(-14.0, 36.0)` | `3.29` | `-2.26` (`-0.72π`) | `7.4 × 5.8 m` | Via 2 Sudeste — Moradia da ponte |
| 15 | `market_stall_1` | `market_stall` (Toldo vermelho `0x9c3d2d`) | Preservado | `(-31.0, 12.0)` | `3.46` | `0.15` | `4.0 × 2.2 m` | Praça Norte — Banca de mantimentos |
| 16 | `market_stall_2` | `market_stall` (Toldo azul `0x2f5f78`) | Preservado | `(-26.0, 29.0)` | `3.51` | `-2.65` | `4.0 × 2.2 m` | Praça Sudeste — Banca de tecidos |
| 17 | `market_stall_3` | `market_stall` (Toldo ocre `0xb58632`) | Preservado | `(-39.0, 34.0)` | `3.53` | `2.30` | `4.0 × 2.2 m` | Praça Sul — Banca de grãos |
| 18 | `market_stall_4` | `market_stall` (Toldo verde `0x3b6e4c`) | **Novo (P2-03)** | `(-40.5, 13.5)` | `3.57` | `0.55` | `4.0 × 2.2 m` | Praça Noroeste — Banca de ervas e poções |

### Especificação do 2º Interior Acessível (`warden_barracks_interior` — P2-07)

- **Localização:** `(-31.5, 36.0)`, `rotationY = 0.92 rad` (porta voltada para Leste-Nordeste, de frente para o jogador que desce a `overlook_path` em direção à Praça).
- **Arquitetura e Colisão:**
  - Segue o mesmo padrão comprovado da Taverna em `VillageBuilder.ts`: piso caminhável `WalkableDeck` (`id: 'guardhouse_interior_floor'`, altura `groundY + 0.14 m`, superfície `'wood'`), 4 paredes perimetrais com abertura frontal de `2.0 m` para porta articulada com `E` (`action: 'toggle_door'`), e colisor dinâmico `guardhouse_door_collider` desativado quando aberta.
  - Mobiliário interno leve (sem obstruir câmara): mesa de mapas/relatórios de patrulha de Whisperwood, suporte de armas, baú de suprimentos e lanterna de teto aquecida.

---

## 4. Posições Exatas dos NPCs (`FUTURE_NPC_ANCHORS` — P2-05 / P2-06)

Para cumprir o requisito de **3 NPCs ativos e interativos dentro de Oakhaven-Cidade** (sem bloquear portas, bancas ou splines de rua), os anchors de `FUTURE_NPC_ANCHORS` em `src/config/worldData.ts` ficam definidos assim:

| ID (`FutureNpcAnchor.id`) | Papel (`role`) | Região | Coordenadas `(x, z)` | `y` (m) | `facingY` (rad) | Posicionamento Contextual e Função no Loop |
|---|---|---|---|---:|---:|---|
| `npc_innkeeper` | `innkeeper` (Estalajadeiro Bram) | `oakhaven` | `(-40.5, 22.8)` | `3.59` | `1.40` | Entre a porta da Taverna `(-41.2, 25.3)` e o Quadro de Avisos `(-39.2, 21.8)`. Recebe o jogador na Praça, contextualiza rumores de Whisperwood/Mossgate. |
| `npc_smith` | `blacksmith` (Mestre Ferreiro Torin) | `oakhaven` | `(-19.2, 17.5)` | `3.31` | `3.00` | Em frente à bigorna da Ironoak Blacksmith `(-20.5, 18.2)`, olhando para a Rua da Ponte. Diálogo de equipamento/preparação antes da ponte. |
| `npc_warden` | `warden` (Capitã da Guarda Elira) | `oakhaven` | `(-28.2, 33.8)` | `3.56` | `0.85` | À entrada do 2º Interior (`warden_barracks_interior` em `-31.5, 36.0`) na chegada pelo Mirante. **Quest giver principal** (missão cidade → Mossgate → cidade). |
| `npc_scholar` *(reserva/ruínas)* | `scholar` (Erudito Aldous) | `mossgate_ruins` | `(67.5, 18.2)` | `7.18` | `-1.10` | Mantido como âncora opcional na entrada de Mossgate Ruins sem interferir nos 3 NPCs da cidade. |

> **Nota sobre `npc_warden`:** No `worldData.ts` atual, `npc_warden` estava apontado para `highspire_keep` `(3.4, -76.5)`. Em `P2-05`, movê-lo para `(-28.2, 33.8)` em `oakhaven` garante os **3 NPCs na cidade** exigidos pelo Gate B (`ACCEPTANCE.md` e `WORLD_AND_GAMEPLAY.md`) logo na chegada do jogador.

---

## 5. Pass de Props e Micro-Histórias (`WorldDecorations` & `EnvironmentProps` — P2-04)

Os props permanecem fora do eixo central das 3 vias (`roadWeight < 0.25` ou encostados às fachadas):

1. **Entrada Sul / Mirante → Via 1:**
   - Marco de madeira preservado (`overlook_signpost` em `-17.5, 44.5`).
   - Lanterna de poste junto à Guarita Sul `(-15.8, 42.5)` e caixotes de patrulha ao lado do Posto da Guarda `(-33.8, 33.2)`.
2. **Praça Central e Mercado (`(-36, 22)`):**
   - Fogueira central preservada (`village_square_fire` em `-34.0, 25.5`, raio de colisão `0.85 m`, deixando anel de circulação livre de `6–8 m` ao redor).
   - Quadro de avisos preservado (`tavern_board` em `-39.2, 21.8`).
   - Barris e mesa externa da taverna junto à fachada `(-42.5, 28.2)`.
3. **Saída Leste → Old Arch Bridge:**
   - Carroça de mercador (`merchant_wagon` em `-18.0, 27.0`, `rotY: -0.30`) estacionada no recuo sul da Rua da Ponte, deixando `4.8 m` livres na faixa de calçamento norte.
   - Cercas de madeira (`VILLAGE_FENCES`) delimitando o perímetro oeste `(-62, 18 → -59, 34)`, sul da fazenda `(-56, 45 → -40, 45)`, norte `(-48, -3 → -30, -5)` e funil da ponte `(-11, 12 → -5, 19)` / `(-10, 32 → -4, 40)` para guiar o jogador sem bloquear a ponte.

---

## 6. Diagnóstico Técnico: Por Que Cabanas Aparecem com Telhado Aberto / Oco nas Capturas de Baseline (Para Correção em `P2-02`)

Nas capturas `2026-11-29-01-mirante.png` e `2026-11-29-02-oakhaven-praca.png`, as cabanas substituídas por GLBs modulares (`cottage_north_west`, `cottage_north`, `cottage_south_west`, `cottage_south_east`) exibem **três defeitos geométricos combinados** que fazem o telhado parecer aberto, oco e desconectado das paredes:

### Causa 1 — Empenas (Gables) Abertas nos GLBs `Roof_RoundTiles_6x8.glb` e `Roof_RoundTiles_4x4.glb`
- Os modelos `modular_roof_large` (`Roof_RoundTiles_6x8.glb`) e `modular_roof_small` (`Roof_RoundTiles_4x4.glb`) do pacote *Quaternius Medieval Village MegaKit* são **apenas cascas de telha em V invertido**, abertas nas duas extremidades triangulares (sem parede de oitão/empena `Wall_Plaster_Gable` e sem forro inferior fechado).
- Em `CottagePrefab.ts` (linhas 28–40), são montadas apenas 4 paredes retangulares planas (`modular_door`, `modular_wall`, e duas `modular_window`) até `y = wallHeight (3.35 m)` e o telhado é colocado em `roof.root.position.y = wallHeight` (linha 69).
- **Resultado visual:** O triângulo entre o topo da parede retangular (`y = 3.35 m`) e a cumeeira do telhado (`y ≈ 6.05 m`) fica **100% aberto para o vazio** nas fachadas frontal e traseira, permitindo ver o interior oco das telhas e o céu/terreno através da casa.

### Causa 2 — Eixo da Cumeeira Invertido em `90°` + Escala Não-Uniforme Pós-`fitModelToBounds`
- Nos arquivos GLB originais:
  - `roof_large.glb` (`Roof_RoundTiles_6x8`) tem largura de empena no eixo **X** (`6 m`) e comprimento de cumeeira no eixo **Z** (`8 m`).
  - Porém, o footprint das cabanas em `WorldBuilder.ts` (linhas 97–98) define `width = 7.4` (no eixo **X**, onde fica a porta frontal em `z = +depth/2`) e `depth = 5.8` (no eixo **Z**).
- Em `CottagePrefab.ts` (linhas 63–68):
  ```ts
  if (!roof || !fitModelToBounds(roof.root, { maxHeight: 2.7 })) return null;
  const roofSize = new THREE.Box3().setFromObject(roof.root).getSize(new THREE.Vector3());
  roof.root.scale.x *= (size.width + 0.5) / roofSize.x;
  roof.root.scale.z *= (size.depth + 0.6) / roofSize.z;
  ```
- Isso orienta a abertura triangular da empena diretamente para a **fachada frontal da porta (`+Z`)**, esticando o eixo X para `7.9 m` e comprimindo o eixo Z para `6.4 m`. Assim, quem olha para a frente da cabana (como na Praça em `02-oakhaven-praca.png`) enxerga diretamente dentro do vão triangular aberto do telhado.

### Causa 3 — Frestas nos Cantos e Falta de Fundação (`Plinth`) nas Paredes Modulares
- Os GLBs `wall_door.glb`, `wall_plaster.glb` e `wall_window.glb` possuem um offset de nó (`translation.z = -0.1108`) e espessura fina (`~0.42 m`).
- Quando `fitModelToBounds(instance.root, {})` centraliza cada parede individualmente pelo seu `Box3` e `CottagePrefab.ts` posiciona os 4 `holder` exatamente nas arestas matemáticas (`±size.width / 2`, `±size.depth / 2`) escalando apenas `scale.x` e `scale.y`, as quinas externas não se sobrepõem (deixando fendas verticais nas 4 arestas) e não há base de pedra (`plinth`) abaixo de `y = 0`, fazendo cantos flutuarem em terrenos com leve inclinação.

### Plano de Correção Direto para `P2-02` (`src/world/CottagePrefab.ts`)

1. **Fechar os Oitões (Gable Fillers) e o Forro (Soffit/Attic Core):**
   - Adicionar um bloco central interno/forro (`BoxGeometry(size.width - 0.15, wallHeight - 0.05, size.depth - 0.15)`) ou empenas triangulares (`createGableRoofGeo` / prisma de argamassa `plasterTimber`) preenchendo o triângulo sob o telhado GLB, eliminando qualquer visão vazada através da casa ou de janelas/portas abertas.
2. **Adicionar Fundação de Pedra (`Plinth`) e Colunas de Canto (`Corner Posts`):**
   - Incluir uma base `BoxGeometry(size.width + 0.35, 1.2, size.depth + 0.35)` em `y = -0.55` para ancorar a cabana em qualquer inclinação do terreno, mais 4 vigas verticais de madeira escura (`0.28 × wallHeight × 0.28`) nos cantos `(±size.width/2, ±size.depth/2)` para vedar 100% as juntas entre módulos Quaternius.
3. **Alinhar Orientação da Cumeeira e Variar Tipologias:**
   - Suportar ao menos **3 variações visuais** em `CottagePrefab.ts` (ex.: cumeeira transversal paralela à fachada frontal via rotação `Math.PI / 2` do telhado antes do scale XZ, cumeeira frontal com empena preenchida em enxaimel, e variante com alpendre/chaminé lateral), garantindo que as 14 edificações de Oakhaven não pareçam clones.
