# Catálogo de assets — fontes, integração, licenciamento e próximas aquisições

**Regra:** inventário vivo. Não confundir imagem de prévia, pacote gratuito, asset realmente instalado e asset efetivamente renderizado. As URLs desta página apontam para **fontes oficiais**; o bootstrap atual baixa um subconjunto de 18 GLBs de **espelhos públicos pinados**.

## Pipeline existente: funcional e pronto para comparar

1. `bun install && bun run assets:bootstrap && bun run dev` instala os **18 GLBs selecionados** no disco local (não no Git). Ver [bootstrap](../../scripts/assets/bootstrap-quaternius.mjs).
2. O bootstrap confirma hash de blob Git e cabeçalho GLB, além de copiar documentos de proveniência/licença para `public/assets/licenses/quaternius/`; somente após sucesso escreve IDs em `public/assets/installed-packs.json`.
3. `src/assets/AssetManifest.ts` + `QuaterniusStarterManifest.ts` catalogam caminhos e licenças; `AssetManager` carrega GLBs com `GLTFLoader` + `MeshoptDecoder` e clona com `SkeletonUtils.clone`.
4. `WorldBuilder/CottagePrefab/WorldDecorations/EnvironmentProps` usam assets da vila e natureza. `GameEngine/RangerModel/CombatVisuals` usam personagens. Os assets não incluídos no bootstrap podem estar apenas registrados, **sem conexão real ao cenário**.
5. Após mudanças de licença, origem ou modelo, atualizar o manifesto, README, catálogo e hashes; fazer análise jurídica separada para QAL/uso restrito. O hash valida **integridade de origem**, não prova titularidade.

## 18 assets já preparados pelo bootstrap (não comprometidos no Git)

Todos listados em `scripts/assets/bootstrap-quaternius.mjs`; **não alterar o ID sem atualizar seus consumidores**.

| IDs de runtime | Destino local | Uso/código |
|---|---|---|
| `adventurer_hero` | `characters/adventurer_hero.glb` | Cavaleiro animado transitório: `RangerModel`, `CharacterAnimator` |
| `skeleton_warrior_future` | `characters/skeleton_warrior.glb` | Um tipo de inimigo: `CombatVisuals` |
| `quaternius_sword` | `props/sword.glb` | Espada: verificar socket/uso real antes de declarar implementada |
| `modular_wall`, `modular_window`, `modular_door` | `buildings/wall_*.glb` | Fachadas de cabanas: `CottagePrefab` |
| `modular_roof_small`, `modular_roof_large` | `buildings/roof_*.glb` | Telhados de cabanas |
| `prop_wagon`, `prop_vine`, `prop_fence` | `props/wagon.glb`, `vine.glb`, `fence.glb` | `WorldDecorations` |
| `pine_tree`, `pine_tree_alt` | `vegetation/pine_tree*.glb` | Silhuetas de pinheiros, até 12 substituições por espécie |
| `oak_tree`, `oak_tree_alt` | `vegetation/oak_tree*.glb` | Silhuetas folhosas |
| `rock_medium_a`, `rock_medium_b` | `vegetation/rock_medium_*.glb` | Rochas de cenário |
| `flower_group` | `vegetation/flowers.glb` | Flores decorativas |

**Fontes dos 18 modelos:**
- Quaternius **Animated Knight** (CC0) — https://quaternius.com/packs/knightcharacter.html — espelho imutável `ilrein/warptracker@71bbfbdfacd118196994b26da68eec1876d55c6b`;
- Quaternius **Animated Monster** (CC0) — https://quaternius.com/packs/animatedmonster.html — mesmo espelho;
- Quaternius **Medieval Village MegaKit Standard** (arquivo LICENSE verificado CC0) — https://quaternius.itch.io/medieval-village-megakit — espelho `parrisdigital/repo-magical-kingdom@214dec451d66358af7be4df42ad44c9bdf0a8cb8`;
- Quaternius **Stylized Nature MegaKit Standard** (LICENSE verificado CC0) — https://quaternius.itch.io/stylized-nature-megakit — mesmo espelho.

**Download exato:** usar o script, não adicionar dependência de URLs de terceiros em runtime. Checar snapshots de origem em [THIRD_PARTY_ASSETS](../THIRD_PARTY_ASSETS.md). Escrever assets apenas de fontes permitidas; para versões Standard/Pro/Source, conferir se o modelo selecionado existe na versão adquirida.

## Pacotes oficiais recomendados por fase

| Prioridade | Categoria / objetivo | Página de download | Status no projeto | Licença/atenção |
|---|---|---|---|---|
| A | Conjunto humanoide **Universal Base Characters** | https://quaternius.com/packs/universalbasecharacters.html | **Planejado**, não instalado | Conferir Standard e licença do ZIP; teste rig em sandbox |
| A | Roupas/armaduras **Modular Character Outfits – Fantasy** | https://quaternius.com/packs/modularcharacteroutfitsfantasy.html | **Planejado** | Complementa base; não presumir clips compatíveis sem teste |
| A | **Universal Animation Library 1** | https://quaternius.com/packs/universalanimationlibrary.html | **Planejado** | Verificar clips/rig e nomes; mapear `idle/walk/run/attack/hit/death` |
| B | **Universal Animation Library 2** | https://quaternius.com/packs/universalanimationlibrary2.html | Opcional futuro | Conferir seleção gratuita e origem |
| A | **Medieval Village MegaKit** | https://quaternius.com/packs/medievalvillagemegakit.html | Subconjunto **instalável** | Versão Standard CC0 verificada no espelho; edição PRO é diferente |
| A | **Stylized Nature MegaKit** | https://quaternius.com/packs/stylizednaturemegakit.html | Subconjunto **instalável** | Standard CC0 verificada no espelho |
| A | **Fantasy Props MegaKit** | https://quaternius.com/packs/fantasypropsmegakit.html | Planejado por objeto | Objetos contextuais, não importar pacote inteiro |
| B | **Animated Monster Pack** | https://quaternius.com/packs/animatedmonster.html | 1 esqueleto instalado via bootstrap | Para variantes, verificar licença, rigs e animações |
| B | **Ultimate Monsters** | https://quaternius.com/packs/ultimatemonsters.html | Planejado | Conferir Standard/CC0 do download específico |
| B | **Kenney Fantasy Town Kit** | https://kenney.nl/assets/fantasy-town-kit | Alternativa placeholder | CC0; coerência visual precisa aprovação |
| B | **KayKit Skeletons / Dungeon** | https://kaylousberg.itch.io/kaykit-skeletons · https://kaylousberg.itch.io/kaykit-dungeon-pack | Alternativa | CC0; estilo pode divergir de Quaternius |
| B | **Poly Haven** HDRIs/PBR | https://polyhaven.com/ | Planejado por material | CC0 para assets identificados; converter HDRI para PMREM |
| B | **ambientCG** PBR | https://ambientcg.com/ | Planejado por material | CC0; usar albedo/normal/roughness corretamente |
| C | **OpenGameArt** | https://opengameart.org/ | Recurso suplementar | Filtrar **CC0** por asset; outras licenças não equivalem |

## Integração de novos assets em Three.js

1. **Baixar** do autor; registrar `author/package/url/download-edition/DATE/LICENSE` no catálogo, guardar cópia da licença. Não transferir uma licença CC0 de um pacote para outro.
2. **Verificar** que `.glb` contém modelo real e é adequado à câmera (triângulos, skin, textura, pivot). Modelos `.fbx`/`.blend`/`.obj`: Blender → glTF Binary `.glb`. Não renderizar formatos específicos de Unity/Unreal.
3. **Normalizar** unidades (1u≈1m), pivô no piso e direção frontal; preservar hierarquia dos ossos e clips. Não usar `ModelPlacement` para distorcer humanoide por eixos.
4. **Otimizar** somente após QA: glTF-Transform (prune/dedup/texture-compress), `Meshopt` quando apropriado. `AssetManager` já registra `MeshoptDecoder`; adicionar Draco/KTX2 decoders **somente se** pipeline gerar essas extensões.
5. **Registrar** no `ASSET_MANIFEST`, path em `public/assets/*` e ID instalado. **Conectar** em `WorldBuilder`, `WorldDecorations`, `EnvironmentProps`, `RangerModel` ou inimigo; ser declarado no manifesto não basta.
6. **Testar** loading/404, materiais, escala, orientação, materiais compartilhados/dispose, animações, colisões, FPS. Se falhar, fallback procedural e log de erro.
7. **Relatórios:** hash SHA-256 do arquivo instalado, licença, foto/screenshot, draw calls/triângulos antes/depois e comparação visual em `docs/production/progress/`.

## Licenciamento e segurança

- Nunca copiar GLBs de outros jogos comerciais nem buscar via sites de ripping.
- Asset `free to download` pode proibir redistribuição; não confundir licença de uso com redistribuição do binário num repo público. Verificar a versão **realmente baixada**.
- Prefira assets CC0 do criador; imagens de referência embutidas em Markdown **não** autorizam republicá-las como modelos/texturas.
- Evitar `curl ... | bash` de fornecedores não auditados. Os scripts do projeto baixam URLs fixas e verificam hashes.
- Ver [galeria de fontes](../visual-references/README.md) e [pipeline existente](../asset-pipeline.md).
