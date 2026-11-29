# Referências visuais — Vale of Eldermere

> **Uso:** briefing visual para os agentes Hydrogen/Herdr. **Não** é uma pasta de modelos para download nem autorização para copiar imagens de terceiros. As prévias abaixo são incorporadas por URL do repositório oficial de Quaternius; o projeto não redistribui essas imagens. Verificar a licença de **cada ZIP/modelo** antes de distribuir assets.

## Objetivo visual

Criar um **action RPG medieval em terceira pessoa** com leitura, escala e riqueza ambiental comparáveis às boas práticas de jogos comerciais de fantasia. Referência de ambição: imersão, exploração e acabamento de um RPG como Skyrim; **não copiar** mapas, personagens, marcas, interface, trilha sonora ou arte de Skyrim. A direção viável para a equipe/Three.js é **stylized grounded**: anatomia humana plausível, materiais coerentes, cenários densos onde o jogador se aproxima e silhuetas legíveis.

## Painel A — Cidade medieval (Oakhaven ampliada)

![Quaternius Medieval Village MegaKit — imagem oficial](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/medievalvillagemegakit.jpg)

![Medieval Village Standard — peças efetivamente acessíveis na edição gratuita](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/medievalvillagemegakit/standard.jpg)

**Aplicar em:** `Oakhaven Village` (`x:-36,z:22`), ruas com funções, praça, mercado, taverna funcional, ferraria, muralha/portão **somente se a topologia do vale comportar**. **Evitar:** cidade gigante sem NPCs, fachadas lindas sem caminhos navegáveis, interiores bloqueados e módulos com juntas abertas.

- [Página oficial](https://quaternius.com/packs/medievalvillagemegakit.html) · [Download Standard](https://quaternius.itch.io/medieval-village-megakit)
- Código: `src/world/CottagePrefab.ts`, `VillageBuilder.ts`, `WorldBuilder.ts`, `src/config/worldData.ts`.
- Meta de composição: entrada com vista memorável, três ruas reconhecíveis, uma praça com personagens e objetos, duas fachadas únicas, a taverna jogável preservada.

## Painel B — Floresta Whisperwood e ruínas

![Quaternius Stylized Nature MegaKit — prévia oficial](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/stylizednaturemegakit.jpg)

![Stylized Nature Standard — prévia oficial da edição gratuita](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/stylizednaturemegakit/standard.jpg)

**Aplicar em:** `Whisperwood` (`x:68,z:24`), `Mossgate Ruins` (`x:72,z:16`), corredor até Hollowdeep (`x:100,z:-18`). Usar composição em camadas: troncos próximos detalhados, vegetação/rochas de média distância, fundo instanciado, névoa volumétrica **simulada com técnicas econômicas**, clareiras que revelam inimigos e rotas.

- [Página oficial do pacote de natureza](https://quaternius.com/packs/stylizednaturemegakit.html) · [Download Standard](https://quaternius.itch.io/stylized-nature-megakit)
- Código: `src/world/EnvironmentProps.ts`, `Terrain.ts`, `WorldDecorations.ts`, `src/rendering/LightingSystem.ts`.
- Evitar floresta uniforme: 2–3 biomas/variações locais, contrastes de luz, trilha identificável, clareira de combate com visibilidade.

## Painel C — Humanos e equipamentos

![Universal Base Characters — Quaternius](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/universalbasecharacters.jpg)

![Modular Character Outfits Fantasy — Quaternius](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/modularcharacteroutfitsfantasy.jpg)

**Aplicar em:** protagonista, guardas, comerciante, ferreiro, estalajadeiro. Priorizar personagens com altura/proporções regulares, silhuetas de equipamento diferentes e animações semanticamente corretas (não misturar esqueletos sem retargeting).

- [Personagens-base](https://quaternius.com/packs/universalbasecharacters.html) · [Outfits](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html)
- [Animações 1](https://quaternius.com/packs/universalanimationlibrary.html) · [Animações 2](https://quaternius.com/packs/universalanimationlibrary2.html)
- Código: `src/player/RangerModel.ts`, `CharacterAnimator.ts`, `src/assets/AssetManager.ts`.

## Painel D — Props, inimigos e acabamento

![Fantasy Props MegaKit — Quaternius](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/fantasypropsmegakit.jpg)

![Animated Monster Pack — Quaternius](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/animatedmonster.jpg)

![Ultimate Monsters — Quaternius](https://raw.githubusercontent.com/Quaternius/quaternius.github.io/main/assets/images/fullres/ultimatemonsters.jpg)

- [Fantasy Props MegaKit](https://quaternius.com/packs/fantasypropsmegakit.html) · [Animated Monster](https://quaternius.com/packs/animatedmonster.html) · [Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html)
- Usar props para contar histórias locais, nunca despejar tudo no cenário. Inimigos distintos precisam de silhuetas/ataques/telegraphs distintos.
- Verificar se a **edição Standard gratuita** de cada pacote contém o modelo desejado; miniaturas de edições pagas não são evidência de disponibilidade.

## Imagens anteriores já incluídas no repositório

Esses arquivos já existem em `public/assets/aistudio/` e podem ser usados como **referências históricas do próprio projeto**. Seus nomes não indicam a cena retratada; revisar visualmente antes de usá-los como especificação:

| Ref | Prévia existente |
| --- | --- |
| R1 | ![Referência anterior R1](../../public/assets/aistudio/2ea7664938c5c34e788ec30acebced33cbbd57501309e49c837baf9bcc686dcf_f9944588.jpg) |
| R2 | ![Referência anterior R2](../../public/assets/aistudio/8cab6d21e4ca798d6b07e96ae40b09a26c4fde3a96ae04cd3da4c042506b2229_eb5070d5.jpg) |
| R3 | ![Referência anterior R3](../../public/assets/aistudio/8f1f501f39400839cd9de67703c9d67b6f8a0c410dcf0cfed0b1a90ce478ed34_1f918507.jpg) |
| R4 | ![Referência anterior R4](../../public/assets/aistudio/e7bca5b2dd8fbb76465766175dda15fea127c520138989c1cf39d0e4125645d9_7d5c5970.jpg) |
| R5 | ![Referência anterior R5](../../public/assets/aistudio/8cab6d21e4ca798d6b07e96ae40b09a26c4fde3a96ae04cd3da4c042506b2229_eb5070d5.jpg) |

**Checklist por captura:** `Oakhaven Gate` (estabelecimento), `City Square` (vida), `Tavern Interior` (funcional), `Bridge Transition` (conectividade), `Forest Entry` (mistério), `Mossgate Combat` (leitura), `Enemy Telegraph` (ação). Guardar novas capturas em `docs/visual-references/screenshots/` com nomes e data após validar direitos; não modificar assets de terceiros para fabricar um screenshot do jogo.

Leitura complementar: [Direção artística](./ART_DIRECTION.md), [fontes e licenças](../production/ASSET_SOURCES.md), [guia de QA](../production/ACCEPTANCE.md).
