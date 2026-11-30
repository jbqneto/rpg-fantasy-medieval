# P0-Assets-Inventory — t18 (read-only)

Data: 2026-11-29 · Modelo: claude-haiku-5-5 · Escopo: leitura apenas. Nenhum arquivo fora de `.hc-comms/to-t8/` foi alterado.

Fontes cruzadas: `docs/production/ASSET_SOURCES.md`, `src/assets/AssetManifest.ts`, `src/assets/QuaterniusStarterManifest.ts`, `public/assets/installed-packs.json`, `public/assets/licenses/quaternius/`, além de consumidores em `src/` e do `scripts/assets/bootstrap-quaternius.mjs`.

## Verificação rápida

- `installed-packs.json` lista **18 IDs**, e os 18 arquivos `.glb` existem em `public/assets/` (buildings 5, characters 2, props 4, vegetation 7).
- Licenças em `public/assets/licenses/quaternius/`: `medieval-village-standard-LICENSE.txt`, `stylized-nature-standard-LICENSE.txt` e `animated-character-source-NOTES.md`. **Não há arquivo de licença próprio do Animated Knight/Monster dentro dessa pasta**; as notas cobrem o caso.
- Nenhum consumidor de `src/` carrega `pine_tree_alt`, `oak_tree_alt` ou `quaternius_sword`, então estão instalados mas não conectados à cena.

## (1) Os 18 GLBs instalados e seus usos

| ID de runtime | Arquivo | Uso real no código | Situação |
|---|---|---|---|
| `adventurer_hero` | characters/adventurer_hero.glb | Herói: `GameEngine.ts:270` (`instantiateModel`), `RangerModel`, `CharacterAnimator` | Ligado. Clips idle/walk/run/jump/dodge ainda não verificados (P1-01) |
| `skeleton_warrior_future` | characters/skeleton_warrior.glb | Inimigo: `CombatVisuals.installEnemyModel` (`CombatVisuals.ts:73`), `CombatContracts.ts:134` | Ligado, com fallback procedural se não instalado |
| `quaternius_sword` | props/sword.glb | Nenhum consumidor em `src/` | **Instalado mas não conectado** (falta socket, P1-02) |
| `modular_wall` | buildings/wall_plaster.glb | `CottagePrefab.ts:12,34` | Ligado |
| `modular_window` | buildings/wall_window.glb | `CottagePrefab.ts:31-38` (2 janelas por casa) | Ligado |
| `modular_door` | buildings/wall_door.glb | `CottagePrefab.ts:32` | Ligado |
| `modular_roof_small` | buildings/roof_small.glb | `WorldBuilder.ts:101` (cabanas não-slate) | Ligado |
| `modular_roof_large` | buildings/roof_large.glb | `WorldBuilder.ts:101` (cabanas slate) | Ligado |
| `prop_wagon` | props/wagon.glb | `WorldDecorations.ts:19` (`merchant_wagon`) | Ligado |
| `prop_vine` | props/vine.glb | `WorldDecorations.ts:24-25` (2 instâncias) | Ligado |
| `prop_fence` | props/fence.glb | `WorldDecorations.ts:21-23` (3 instâncias) | Ligado |
| `pine_tree` | vegetation/pine_tree.glb | `EnvironmentProps.ts:896` (até 12 substituições) | Ligado |
| `pine_tree_alt` | vegetation/pine_tree_alt.glb | Nenhum consumidor em `src/` | **Instalado mas não usado** |
| `oak_tree` | vegetation/oak_tree.glb | `EnvironmentProps.ts:898` | Ligado |
| `oak_tree_alt` | vegetation/oak_tree_alt.glb | Nenhum consumidor em `src/` | **Instalado mas não usado** |
| `rock_medium_a` | vegetation/rock_medium_a.glb | `WorldDecorations.ts:26,29` | Ligado |
| `rock_medium_b` | vegetation/rock_medium_b.glb | `WorldDecorations.ts:27,28` | Ligado |
| `flower_group` | vegetation/flowers.glb | `WorldDecorations.ts:30-32` (3 canteiros) | Ligado |

Observação: `CombatContracts.ts:84` ainda diz "KayKit Skeletons" no comentário, mas o asset é Quaternius Animated Monster. É só um comentário desatualizado, sem efeito em runtime.

## (2) O que já existe para P2 (cidade) e P3 (2º monstro/vegetação)

**P2 — Oakhaven-Cidade** (`TASKS.md` P2-02 a P2-07):

- **Fachadas e telhados modulares** (wall, window, door, roof small/large) cobrem cabanas. A montagem é feita por `createQuaterniusCottage` em `WorldBuilder`. Existe **uma tipologia de parede**, mas P2-02 pede ao menos 3 tipologias testadas.
- **Mobiliário urbano**: vagão, cerca e vinhas. Coberto parcialmente (P2-04).
- **Vegetação/paisagem**: canteiros de flores e rochas podem reforçar praça e jardins.
- **Fallback de casa inteira**: `medieval_house_a` é chamado em `WorldBuilder.ts:105`, mas **não está instalado**. `instantiateModel` retorna `null` para IDs não carregados, então a casa é pulada. Não quebra, mas não há fallback visual real.
- **Taverna e ferraria**: o `medieval_tavern` está só no manifesto (sem arquivo e sem consumidor). Não verifiquei de onde vem a taverna atual no código; isso precisa ser checado antes de P2-07.

**P3 — Whisperwood e monstros** (`TASKS.md` P3-02, P3-03):

- **2º arquétipo de monstro**: não há asset instalado. Só o esqueleto existe. O Animated Monster Pack tem outros monstros, mas nenhum foi extraído. Hoje só há fallback procedural, e P3-03 exige o 2º arquétipo de asset licenciado **ou** fallback próprio.
- **Vegetação**: pinheiros (2 variantes, 1 conectada), carvalhos (2 variantes, 1 conectada), 2 rochas, 1 grupo de flores. **Faltam** cogumelos, troncos caídos, ruínas e variantes de LOD (P3-02).

## (3) Lacunas: fallback procedural ou novo pack CC0 verificado

| Lacuna | Caminho sugerido | Justificativa |
|---|---|---|
| 2º monstro (P3-03) | Fallback procedural, ou CC0 verificado do Animated Monster/Ultimate Monsters (com licença por arquivo) | Nenhum monstro extra instalado |
| Cogumelos, troncos, ruínas, folhagem LOD (P3-02) | Procedural, ou verificar se o pacote Stylized Nature (fonte já usada) contém esses modelos antes de baixar mais | Sem asset atual; conteúdo do pack completo não foi inspecionado |
| Casa inteira (`medieval_house_a`) | Remover a chamada ou usar só o modular | Não instalado; a casa desaparece em silêncio |
| NPCs de P2-05 (3 personagens) | Reutilizar `adventurer_hero` com outra cor/material, ou Universal Base Characters (Planejado, não instalado) | Só há um humanoide |
| Interiores e objetos de cidade (P2-04, P2-07: barris, caixas, lanternas) | `fantasy_props_crate` (Fantasy Props MegaKit, licença não verificada) ou procedural | Sem arquivo |
| Espada (P1-02) | Conectar `quaternius_sword` ao socket | Já instalada, falta integração |
| Animações do herói | Verificar clips do `adventurer_hero`; `adventurer_animations` (KayKit) não está instalado e a política do repo proíbe KayKit | Dependência a resolver em P1-01 |

### Entradas no manifesto sem arquivo (não instaladas)

`medieval_tavern`, `medieval_house_a`, `dungeon_arch`, `fantasy_props_crate`, `adventurer_animations`. Os caminhos apontam para `/assets/buildings/*.glb`, `/assets/props/supply_props.glb` e `/assets/animations/*.glb`, que não existem. Nenhum deles é carregado pelo `AssetManager` porque ele só carrega IDs de `installed-packs.json`, mas o `WorldBuilder` chama `medieval_house_a`.

**Atenção a conflito de política:** `docs/THIRD_PARTY_ASSETS.md` e o manifesto citam KayKit (`dungeon_arch`, `adventurer_animations`), enquanto `public/assets/licenses/quaternius/animated-character-source-NOTES.md` diz "No KayKit packs". Antes de instalar qualquer um deles, resolva essa contradição.

## Pontos de atenção para o lead

1. `src/__tests__/WorldAndMovement.test.ts` valida só o manifesto, não a existência dos arquivos. Os 5 IDs sem arquivo passam sem erro.
2. A licença de `medieval_tavern` e `fantasy_props_crate` continua "Verify CC0 vs QAL". Não podem ser instalados como CC0 até verificação.
3. Não rodei o bootstrap nem o jogo. Este inventário é só leitura.

Não checkei `AssetManager.instantiateModel` além da linha 130; o retorno `null` para IDs não carregados foi lido diretamente, não testado em execução.
