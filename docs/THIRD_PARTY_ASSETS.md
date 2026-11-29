# Third-Party Assets & Licensing

## Automated visual starter (CC0 Quaternius)

Run `bun run assets:bootstrap`. The script installs a *curated subset* of 18
GLBs. No third-party binaries are committed to this repository.

| Runtime IDs | Original creator / pack | Official source (license) | Pinned public conversion |
| --- | --- | --- | --- |
| `adventurer_hero`, `quaternius_sword` | Quaternius / Animated Knight | https://quaternius.itch.io/lowpoly-animated-knight (CC0) | https://github.com/ilrein/warptracker |
| `skeleton_warrior_future` | Quaternius / Animated Monster | https://quaternius.itch.io/lowpoly-animated-monsters (CC0) | https://github.com/ilrein/warptracker |
| `modular_*`, `prop_wagon`, `prop_vine`, `prop_fence` | Quaternius / Medieval Village MegaKit Standard | https://quaternius.itch.io/medieval-village-megakit (CC0) | https://github.com/parrisdigital/repo-magical-kingdom |
| `pine_tree*`, `oak_tree*`, `rock_medium_*`, `flower_group` | Quaternius / Stylized Nature MegaKit Standard | https://quaternius.itch.io/stylized-nature-megakit (CC0) | https://github.com/parrisdigital/repo-magical-kingdom |

The original source packs declare CC0; the linked repos describe their
conversion from these source packs. We pin their exact commit and Git blob
hashes in `scripts/assets/bootstrap-quaternius.mjs` to prevent silent changes.
This check proves **byte identity to a pinned mirror**, not the underlying
copyright claim by itself. Commercial use and redistribution of CC0 originals
are permitted, but do not infer that *every* Quaternius release uses CC0:
newer QAL releases require separate permission for redistributing standalone
files (https://quaternius.com/license.html).

The bootstrap models are a temporary compatible fantasy starter. The
higher-fidelity target remains Quaternius Universal Base Characters + Modular
Character Outfits - Fantasy + Universal Animation Library 1/2, which requires
a validated shared rig and a proper exported animated GLB per character.

## Additional curated sources

## Curated Free External Asset Sources (Ready for `AssetManifest`)

| Manifest ID | Pack / Asset | Author | Official URL | License Status | Status in Repo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `adventurer_hero` | Quaternius Animated Knight | Quaternius | https://quaternius.itch.io/lowpoly-animated-knight | CC0; pinned GLB conversion | Bootstrap installer |
| `adventurer_animations` | KayKit — Character Animations | Kay Lousberg | https://kaylousberg.itch.io/kaykit-character-animations | CC0 1.0 Universal (verify bundled LICENSE) | Manifest configured; manual install optional |
| `dungeon_arch` | KayKit — Dungeon Pack | Kay Lousberg | https://kaylousberg.itch.io/kaykit-dungeon-pack | CC0 1.0 Universal (verify bundled LICENSE) | Manifest configured; manual install optional |
| `skeleton_warrior_future` | Quaternius Animated Monster | Quaternius | https://quaternius.itch.io/lowpoly-animated-monsters | CC0; pinned GLB conversion | Bootstrap installer |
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
