# Third-Party Assets & Licensing

> **Transparency Note**: No external third-party `.glb` packs are bundled directly in this repository because itch.io / Quaternius / Kenney downloads require manual browser retrieval and license inspection. The game runs completely out-of-the-box using original procedural 3D geometry and procedural canvas PBR textures, and automatically loads any of the curated packs below once downloaded into `public/assets/` and enabled in `public/assets/installed-packs.json`.

## Curated Free External Asset Sources (Ready for `AssetManifest`)

| Manifest ID | Pack / Asset | Author | Official URL | License Status | Status in Repo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `adventurer_hero` | KayKit — Adventurers Character Pack | Kay Lousberg | https://kaylousberg.itch.io/kaykit-adventurers | CC0 1.0 Universal (verify bundled LICENSE) | Manifest configured; manual install optional |
| `adventurer_animations` | KayKit — Character Animations | Kay Lousberg | https://kaylousberg.itch.io/kaykit-character-animations | CC0 1.0 Universal (verify bundled LICENSE) | Manifest configured; manual install optional |
| `dungeon_arch` | KayKit — Dungeon Pack | Kay Lousberg | https://kaylousberg.itch.io/kaykit-dungeon-pack | CC0 1.0 Universal (verify bundled LICENSE) | Manifest configured; manual install optional |
| `skeleton_warrior_future` | KayKit — Skeletons Character Pack | Kay Lousberg | https://kaylousberg.itch.io/kaykit-skeletons | CC0 1.0 Universal (Milestone 2 enemy) | Manifest configured; manual install optional |
| `medieval_tavern` | Medieval Village MegaKit | Quaternius | https://quaternius.com/packs/medievalvillagemegakit.html | Verify CC0 vs. Quaternius Asset License (QAL) in download | Manifest configured; manual install optional |
| `medieval_house_a` | Fantasy Town Kit | Kenney | https://kenney.nl/assets/fantasy-town-kit | CC0 1.0 Universal | Manifest configured; manual install optional |
| `pine_tree` / `oak_tree` | Ultimate Stylized Nature Pack / Kenney Nature Kit | Quaternius / Kenney | https://quaternius.com/packs/ultimatestylizednature.html / https://kenney.nl/assets/nature-kit | CC0 1.0 (Kenney) / Verify QAL (Quaternius) | Manifest configured; manual install optional |
| `fantasy_props_crate` | Fantasy Props MegaKit | Quaternius | https://quaternius.itch.io/fantasy-props-megakit | Verify CC0 vs. QAL in download | Manifest configured; manual install optional |

## Recommended PBR Terrain & Sky Texture Sources (CC0)

- **Poly Haven** (CC0 PBR stone, cobble, cliff, wood & HDRI skies): https://polyhaven.com/
- **ambientCG** (CC0 PBR ground, grass, dirt, bark & brick maps): https://ambientcg.com/

## Runtime Libraries

- `three` (MIT)
- `@dimforge/rapier3d-compat` (Apache-2.0)
- `lucide-react` (ISC)
- `react`, `react-dom` (MIT)
- `vite`, `vitest`, `typescript`, `tailwindcss` (MIT / Apache-2.0)
