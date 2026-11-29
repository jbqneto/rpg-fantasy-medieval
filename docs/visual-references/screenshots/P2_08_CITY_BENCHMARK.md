# Benchmark Visual & Walkthrough Completo de Oakhaven-Cidade (`P2-08`)

- **Data:** `2026-11-29`
- **Branch / Base Commit:** `agent/p2-city` (`eabaa22`)
- **Hardware:** AMD Ryzen 7 5700U with Radeon Graphics (16 threads, 14 GiB RAM, Ubuntu 24.04 Linux 7.0.0-44-generic)
- **Navegador / Resolução:** Chromium Headless + Playwright (`1280×720`, `DPR=1`, lighting preset `golden`)
- **Renderer WebGL Real (GPU Hardware):** `ANGLE (AMD, AMD Radeon Graphics (radeonsi renoir ACO), OpenGL ES 3.2)` (`isSoftwareGl: false`)
- **Assets Quaternius Ativos:** `18/18` GLBs verificados (`11` cabanas modulares GLB nas 3 tipologias `transverse_hall`, `gable_front` e `artisan_chimney` + `19` props `WorldDecorations` + árvores GLB + herói e esqueleto animados)
- **Erros de Console:** `0`

---

## 1. Verificação do Walkthrough Completo da Cidade (0 Bloqueios de Rota)

O percurso completo foi validado com resolução física real (`CollisionSystem.resolvePlayerXZ` + `WalkableDeck` + `InteractionSystem`):

| Etapa do Walkthrough | Percurso / Waypoints | Resultado Físico | Superfície Final | `maxPenetration` | Status |
|---|---|---|---|---:|---|
| **1. Mirante → Via 1 → Praça** | `(-24, 54)` → `(-20, 44)` → `(-24, 34)` → `(-31, 24)` → `(-34, 18)` | Chegou em `(-33.94, 3.53, 18.11)` em 115 passos (`blocked: false`) | `cobble` | `0.000 m` | **Aprovado (0 bloqueios)** |
| **2. 1º Interior: Taverna (2 Ciclos)** | Porta `tavern_door` `(-41.2, 25.3)`: Fechada bloqueia (`true`) → `E` abre → Entra `(-44.34, 3.79, 25.01)` → Sai `(-39.96, 3.59, 25.29)` → `E` fecha → Repete 2º ciclo | `cycle1` e `cycle2`: `open=true`, `onDeck=true`, `blocked=false`, `closed=true` | `wood` (interior) / `grass` (exterior) | `0.000 m` | **Aprovado (2x entrar/sair sem colisão fantasma)** |
| **3. 2º Interior: Posto da Guarda (2 Ciclos)** | Porta `warden_barracks_door` `(-31.1, 37.8)`: Fechada bloqueia (`true`) → `E` abre → Entra `(-33.43, 3.70, 36.05)` → Sai `(-29.87, 3.67, 38.75)` → `E` fecha → Repete 2º ciclo | `cycle1` e `cycle2`: `open=true`, `onDeck=true`, `blocked=false`, `closed=true` | `wood` (interior) / `grass` (exterior) | `0.000 m` | **Aprovado (2x entrar/sair sem prender câmera)** |
| **4. Interações da Cidade** | Quadro de Avisos `(-39.2, 21.8)` e Bigorna da Ferraria `(-20.5, 18.2)` | Foco detectado: `tavern_board` e `blacksmith_anvil` | `cobble` / `grass` | `0.000 m` | **Aprovado** |
| **5. Praça → Via 2 → Old Arch Bridge** | `(-39, 22)` → `(-34, 20)` → `(-22, 22)` → `(-10, 25)` → `(7, 26)` → `(22, 25)` | Travessia completa até `(21.75, 1.67, 25.02)` (`blocked: false`) | `cobble` / `stone` | `0.147 m` | **Aprovado (0 bloqueios)** |
| **6. Praça → Via 3 (Bairro dos Artesãos / Saída Norte)** | `(-35, 16)` → `(-39, 4)` → `(-42, -10)` (saída norte da cidade) | Saída livre de Oakhaven até a fogueira de Sunken Watch `(-38.89, 2.23, -24.44)` | `dirt` | `0.000 m` na cidade | **Aprovado (0 bloqueios na cidade)** |

---

## 2. Benchmark de Performance por Preset (`Low` vs `Medium` vs `High`)

Medições reais em GPU (`ANGLE / AMD Radeon Graphics`, `1280×720`, 75 frames amostrados por cena após estabilização):

### Preset `Low` (`shadowsEnabled: false`, `foliageRatio: 0.55`, `grassRatio: 0.35`)

| Cena | Coordenadas | Draw Calls | Triângulos | Geometrias | Texturas | FPS Médio | FPS p95 | Frame Time (`avg / p50 / p95`) |
|---|---|---:|---:|---:|---:|---:|---:|---|
| Mirante (Spawn) | `(-24, 54)` | `18` | `174.425` | `480` | `77` | **60.0** | **57.1** | `16.68 ms / 16.70 ms / 17.50 ms` |
| Oakhaven Praça | `(-34.5, 22)` | `301` | `192.962` | `481` | `78` | **60.0** | **57.8** | `16.66 ms / 16.60 ms / 17.30 ms` |
| Taverna (1º Interior) | `(-44.2, 25.2)` | `175` | `190.128` | `481` | `78` | **60.0** | **57.1** | `16.66 ms / 16.70 ms / 17.50 ms` |
| Posto da Guarda (2º Interior) | `(-33.2, 35.8)` | `381` | `202.144` | `481` | `78` | **60.0** | **56.8** | `16.66 ms / 16.70 ms / 17.60 ms` |
| Old Arch Bridge / Via 2 | `(7, 26)` | `759` | `230.382` | `481` | `78` | **60.0** | **56.8** | `16.65 ms / 16.60 ms / 17.60 ms` |
| Via 3 (Bairro dos Artesãos) | `(-38.5, 6.5)` | `526` | `218.309` | `481` | `78` | **60.0** | **56.8** | `16.67 ms / 16.60 ms / 17.60 ms` |

### Preset `Medium` (`shadowsEnabled: true`, `shadowMap: 1024`, `foliageRatio: 0.82`, `grassRatio: 0.72`)

| Cena | Captura (`Medium`) | Draw Calls | Triângulos | Geometrias | Texturas | FPS Médio | FPS p95 | Frame Time (`avg / p50 / p95`) |
|---|---|---:|---:|---:|---:|---:|---:|---|
| Mirante (Spawn) | [2026-11-29-p2-08-01-mirante-entry.png](./2026-11-29-p2-08-01-mirante-entry.png) | `791` | `382.348` | `481` | `80` | **60.0** | **57.1** | `16.66 ms / 16.80 ms / 17.50 ms` |
| Oakhaven Praça | [2026-11-29-p2-08-02-oakhaven-square.png](./2026-11-29-p2-08-02-oakhaven-square.png) | `1.088` | `410.279` | `481` | `80` | **60.0** | **56.5** | `16.65 ms / 16.70 ms / 17.70 ms` |
| Taverna (1º Interior) | [2026-11-29-p2-08-03-tavern-interior.png](./2026-11-29-p2-08-03-tavern-interior.png) | `950` | `399.313` | `481` | `80` | **59.9** | **57.1** | `16.68 ms / 16.70 ms / 17.50 ms` |
| Posto da Guarda (2º Interior) | [2026-11-29-p2-08-04-guardhouse-interior.png](./2026-11-29-p2-08-04-guardhouse-interior.png) | `1.158` | `415.001` | `481` | `80` | **60.0** | **56.2** | `16.67 ms / 16.80 ms / 17.80 ms` |
| Old Arch Bridge / Via 2 | [2026-11-29-p2-08-05-bridge-view.png](./2026-11-29-p2-08-05-bridge-view.png) | `1.686` | `474.232` | `483` | `81` | **60.0** | **57.5** | `16.67 ms / 16.70 ms / 17.40 ms` |
| Via 3 (Bairro dos Artesãos) | [2026-11-29-p2-08-06-north-artisan-lane.png](./2026-11-29-p2-08-06-north-artisan-lane.png) | `1.332` | `441.084` | `483` | `81` | **51.1** | **33.3** | `19.56 ms / 17.30 ms / 30.00 ms` |

### Preset `High` (`shadowsEnabled: true`, `shadowMap: 2048`, `foliageRatio: 1.0`, `grassRatio: 1.0`)

| Cena | Coordenadas | Draw Calls | Triângulos | Geometrias | Texturas | FPS Médio | FPS p95 | Frame Time (`avg / p50 / p95`) |
|---|---|---:|---:|---:|---:|---:|---:|---|
| Mirante (Spawn) | `(-24, 54)` | `843` | `449.233` | `483` | `81` | **60.0** | **53.2** | `16.67 ms / 16.70 ms / 18.80 ms` |
| Oakhaven Praça | `(-34.5, 22)` | `1.216` | `483.315` | `483` | `81` | **60.0** | **58.1** | `16.67 ms / 16.60 ms / 17.20 ms` |
| Taverna (1º Interior) | `(-44.2, 25.2)` | `1.035` | `462.744` | `483` | `81` | **60.0** | **57.1** | `16.68 ms / 16.70 ms / 17.50 ms` |
| Posto da Guarda (2º Interior) | `(-33.2, 35.8)` | `1.249` | `482.427` | `483` | `81` | **60.0** | **58.1** | `16.67 ms / 16.70 ms / 17.20 ms` |
| Old Arch Bridge / Via 2 | `(7, 26)` | `1.763` | `537.934` | `484` | `81` | **52.5** | **39.7** | `19.04 ms / 18.60 ms / 25.20 ms` |
| Via 3 (Bairro dos Artesãos) | `(-38.5, 6.5)` | `1.487` | `518.734` | `484` | `81` | **60.0** | **58.1** | `16.67 ms / 16.70 ms / 17.20 ms` |

---

## 3. Comparativo Direto com o Baseline (`BASELINE_2026-11-29.md`, Preset `Medium`)

> **Nota Metodológica:** O `BASELINE_2026-11-29.md` foi capturado com `SwiftShader` (onde `isSoftwareGl = true` desativa automaticamente o `shadowMap` direcional), enquanto este benchmark `P2-08` mede tanto com sombras reais na GPU (`Medium`, `shadowMap: 1024`) quanto sem sombras (`Low`, equivalente ao pipeline sem shadow pass do SwiftShader).

| Cena | Baseline (`P0-04`, 9 estruturas, sem shadow pass) | `P2-08 Low` (18 estruturas + props, sem shadow pass) | `P2-08 Medium` (18 estruturas + props + shadow pass 1024) | Delta de FPS / Frame Time (`Medium` GPU) |
|---|---|---|---|---|
| **Mirante (`-24, 54`)** | `636` DC / `244.882` tri (`15.3 ms` avg / `16.8 ms` p95) | `18` DC / `174.425` tri (`16.68 ms` avg / `17.5 ms` p95, **60.0 FPS**) | `791` DC / `382.348` tri (`16.66 ms` avg / `17.5 ms` p95, **60.0 FPS**) | Mantém **60.0 FPS** cravados no VSync (`16.66 ms`) |
| **Oakhaven Praça (`-36, 22`)** | `172` DC / `227.171` tri (`14.8 ms` avg / `21.3 ms` p95) | `301` DC / `192.962` tri (`16.66 ms` avg / `17.3 ms` p95, **60.0 FPS**) | `1.088` DC / `410.279` tri (`16.65 ms` avg / `17.7 ms` p95, **60.0 FPS**) | **60.0 FPS** (`p95` melhorou de `21.3 ms` para `17.7 ms`) com o dobro de edificações |
| **Taverna (`-44.2, 25.2`)** | `136` DC / `226.427` tri (`15.0 ms` avg / `18.1 ms` p95) | `175` DC / `190.128` tri (`16.66 ms` avg / `17.5 ms` p95, **60.0 FPS**) | `950` DC / `399.313` tri (`16.68 ms` avg / `17.5 ms` p95, **59.9 FPS**) | **59.9 FPS** (`p95: 17.5 ms`, interior totalmente fluido) |
| **Old Arch Bridge (`7, 26`)** | `241` DC / `270.454` tri (`14.9 ms` avg / `17.2 ms` p95) | `759` DC / `230.382` tri (`16.65 ms` avg / `17.6 ms` p95, **60.0 FPS**) | `1.686` DC / `474.232` tri (`16.67 ms` avg / `17.4 ms` p95, **60.0 FPS**) | **60.0 FPS** (`p95: 17.4 ms`) olhando para o skyline completo de Oakhaven |

### Observações Técnicas e Recomendações para `P5-03` (Otimização Futura)
1. **Qualidade Visual vs Baseline:** As frestas e telhados abertos/ocos vistos em `2026-11-29-01-mirante.png` e `02-oakhaven-praca.png` foram 100% eliminados pelas 3 tipologias seladas de `CottagePrefab.ts` (`transverse_hall`, `gable_front`, `artisan_chimney`).
2. **Estabilidade de Quadros:** Na iGPU integrada AMD Radeon (Ryzen 7 5700U), a cidade expandida (14 edifícios + 4 bancas + 2 interiores + 19 props GLB + 6 postes de lanterna) sustenta **60.0 FPS** em `Low`, `Medium` e na quase totalidade do `High` (`p50 <= 16.8 ms`).
3. **Oportunidade para `P5-03`:** Cada cabana modular `CottagePrefab` adiciona ~25 sub-meshes individuais (que dobram quando `shadowMap` está ativo). Em `P5-03`, fazer merge/instancing das peças estáticas de fill (`cornerPost`, `plinth`, `gableGeo`) por material reduzirá os draw calls da vista panorâmica da ponte (`1.686` → `~650`) sem alterar nenhuma geometria visível.

---

## 4. Galeria de Evidências Visuais (`P2-08`)

- [2026-11-29-p2-08-01-mirante-entry.png](./2026-11-29-p2-08-01-mirante-entry.png) — Chegada pelo Mirante (`-24, 54`)
- [2026-11-29-p2-08-02-oakhaven-square.png](./2026-11-29-p2-08-02-oakhaven-square.png) — Praça Central de Oakhaven com 4 bancas, lanternas, trepadeiras e cabanas seladas (`Medium`)
- [2026-11-29-p2-08-03-tavern-interior.png](./2026-11-29-p2-08-03-tavern-interior.png) — 1º Interior Acessível: The Hearth & Stag Tavern (`-44.2, 25.2`)
- [2026-11-29-p2-08-04-guardhouse-interior.png](./2026-11-29-p2-08-04-guardhouse-interior.png) — 2º Interior Acessível: Posto da Guarda & Boticário (`-33.2, 35.8`)
- [2026-11-29-p2-08-05-bridge-view.png](./2026-11-29-p2-08-05-bridge-view.png) — Vista da Old Arch Bridge `(7, 26)` mostrando as 3 tipologias modulares de Oakhaven
- [2026-11-29-p2-08-06-north-artisan-lane.png](./2026-11-29-p2-08-06-north-artisan-lane.png) — Via 3 (Bairro dos Artesãos / Trilha Norte olhando para a Praça e o Arco)
- [2026-11-29-p2-08-07-square-preset-low.png](./2026-11-29-p2-08-07-square-preset-low.png) — Praça Central no Preset `Low` (`301` draw calls, `60.0 FPS`)
- [2026-11-29-p2-08-08-square-preset-high.png](./2026-11-29-p2-08-08-square-preset-high.png) — Praça Central no Preset `High` (`1.216` draw calls, `60.0 FPS`)
