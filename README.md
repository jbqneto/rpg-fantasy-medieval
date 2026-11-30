# Vale of Eldermere — 3D Medieval High-Fantasy Action RPG Foundation

An original, real-time 3D medieval high-fantasy open-world RPG exploration vertical slice built with **Three.js**, **TypeScript**, **Rapier 3D** (`@dimforge/rapier3d-compat`), **THREE.AnimationMixer**, **Vite**, and **Vitest**.

Inspired by the atmospheric exploration, grounded world-building, and sense of discovery of classic high-fantasy action RPGs — featuring 100% original locations, lore, architecture, and systems engineered as an extensible foundation for Milestone 2 combat, NPCs, quests, and progression.

---

## Implemented Milestone 1 Features

- **Cohesive Traversable Fantasy Region (`Vale of Eldermere`)**:
  - Continuous open alpine valley with rolling meadows, granite cliffs, distant snow-dusted peaks, cobble/dirt road splines, and zero teleportation.
  - **Oakhaven Village**: Half-timbered cottages, blacksmith forge, market stalls, a **fenced village farm**, and **The Golden Antler Tavern** with a hinged interactive door (`E`) and **walkable furnished interior**.
  - **Highspire Keep**: Multi-tower hilltop fortress overlooking the valley from its northern bluff.
  - **Mirror Tarn, Silverbrook River & Highspire Falls**: Glacial lake, cascading waterfall, and the curved **Old Arch Bridge**.
  - **Whisperwood, Mossgate Ruins, Sunken Watch & Hollowdeep Cavern**: Enchanted pine/oak forest with glowing wisps, weathered ruins, and a **walkable 10m-deep cavern rune chamber**.
- **Third-Person Character & `THREE.AnimationMixer`**:
  - Original **Hooded Ranger** with cloak, hood, leather cuirass, burnished pauldron, recurve bow, and quiver.
  - Smooth 6-state crossfaded animation state machine (`idle`, `walk`, `run`, `jumpStart`, `falling`, `landing`) driven by `THREE.AnimationMixer`, ready to swap in external KayKit/Mixamo `.glb` characters & clips via `AssetManager`.
- **Rapier 3D Physics & Fixed-Timestep Simulation**:
  - `@dimforge/rapier3d-compat` WASM world with `KinematicCharacterController`, collision group bitmasks, slope limits, wall sliding, dynamic door collider toggling, and deterministic `1/60s` fixed-step simulation (`FixedStepAccumulator`).
  - Analytical spatial-hash backup for continuous terrain/deck elevation, valley bounds, and collision-aware third-person camera clamping.
- **Responsive Controls, Game States & Thin Semantic HUD**:
  - `WASD` / Arrows to move, `Shift` to sprint, `Space` to jump (with coyote time + jump buffering), `E` to inspect landmarks or open/close the Tavern door, `Esc` for the **Pause Menu**, `H` to collapse/expand controls, `M` to mute audio.
  - Pointer Lock with seamless click-and-drag fallback, mouse wheel zoom, configurable look sensitivity, 3 lighting presets (`Golden Hour`, `Morning Mist`, `Twilight Dusk`), and 3 quality presets (`Low`, `Medium`, `High`).
  - Top-center landmark compass, region discovery banners, lore inspection dialog, and procedural Web Audio ambient soundscape & surface-aware footsteps.
- **Asset Pipeline & Action RPG Contracts**:
  - Centralized `AssetManifest` + `AssetManager` (`GLTFLoader`, `SkeletonUtils.clone`, zero-404 `installed-packs.json` auto-detection).
  - Pure, unit-tested `CombatContracts` (`src/combat/CombatContracts.ts`) for attributes, derived stats, weapons, armor mitigation, blocking, and future enemy archetypes.

---

## Milestone 2 Preview — Live Real-Time Combat (experimental)

A single **Hollowdeep Restless Guard** is now spawned near Whisperwood at world coordinates `(86, 12)`.
The player can fight it directly in the exploration scene without grids or turn transitions.

- **Left-click while pointer locked / F** — light sword swing with a forward-facing arc, cooldown and stamina cost.
- **Hold right mouse button / R** — block incoming damage (consumes stamina).
- **Q** — dodge in the current movement direction, with a brief invulnerability window.
- The skeleton pursues the player inside its aggro radius, telegraphs attacks, loses health and disappears on defeat.
- On player defeat, the encounter resets and the player respawns at Oakhaven.
- Desktop HUD shows HP/stamina and the engaged skeleton's health.

This is a **combat prototype**, not a finished action-combat system: there is not yet a physical sword model tied to a weapon socket, a full attack animation set, navmesh pathfinding, hit-stop, impact effects, or polished enemy behavior. Collision and animations still need manual browser evaluation.

## Hardening and GLB World Integration

- TypeScript `strict` is enabled, and `npm run build` now runs typecheck before bundling.
- GitHub Actions validates TypeScript, Vitest rules and production builds for PRs.
- Rapier simulation advances once per fixed tick, even when no movement keys are pressed. The character controller queries horizontal movement and the existing analytical ground/deck system resolves height.
- Add `medieval_house_a` to `public/assets/installed-packs.json` after installing the actual licensed `public/assets/buildings/house_a.glb` to replace non-interactive cottage visuals; original footprint collisions remain.
- Install `pine_tree` and/or `oak_tree` GLBs to upgrade a limited set of existing forest specimens without sacrificing instanced background vegetation.
- `adventurer_hero`, `adventurer_animations` and `skeleton_warrior_future` are supported by the asset pipeline.

**No third-party GLB binaries are committed to this repository.** The project uses its existing procedural art when licensed asset files have not been installed. See the asset pipeline documentation for exact file names and license requirements.

## Quaternius Visual Vertical Slice (optional)

The first curated, license-audited visual slice can be installed automatically,
without including third-party GLBs in Git history:

```bash
bun install
bun run assets:bootstrap
bun run dev
```

`npm run assets:bootstrap` works as well. The installer downloads **18 selected,
CC0-derived Quaternius GLBs** from immutable GitHub revisions and checks each
Git blob hash and binary header. This includes one animated knight, one
skeleton, cottage walls/doors/roofs, two pine variants, two broadleaf trees,
boulders, flowers, a wagon and village details. It enables successful models
in `public/assets/installed-packs.json` only after all checks complete.

**This script has no need for a paid asset subscription.** The checked binary
sources are pinned public GitHub mirrors of CC0 originals; author attribution
and the exact source URLs are recorded in
[`docs/THIRD_PARTY_ASSETS.md`](./docs/THIRD_PARTY_ASSETS.md).

To see how the game changes, compare **before** and **after** running the
bootstrap. The original procedurally generated world remains playable when the
models are not installed. The Blacksmith and explorable Tavern are deliberately
left procedural for now to preserve door/interior gameplay.

The installer intentionally writes locally generated .glb files that are
gitignored. To ship a build **with** 3D assets on a hosting platform, execute
`bun run assets:bootstrap && bun run build` as the deployment build command.
An asset-specific GitHub Actions workflow validates the same installation
path and attaches the built `dist/` as a downloadable preview artifact.

**Visual QA pending:** model rotations, modular panel junctions, enemy rig
animation and performance must be inspected in a browser on target hardware.
The animated knight/skeleton are production-free *starter models*, not yet
the desired Universal Base Characters + modular armor final art direction.

## Mobile/Desktop Display Strategy & Production Assets

The game uses `src/ui/displayStrategy.ts` to select a **compact touch-first HUD
and low graphics preset on mobile**, versus a **detailed mouse/keyboard HUD
and high preset on desktop**. Mobile controls now include attack, hold-to-block,
dodge, movement, sprint, jump and interaction; manually saved graphics quality
is respected. See [responsive display strategies](./docs/display-strategies.md).

**Production build always installs verified 3D assets first:**

```bash
bun install --frozen-lockfile
bun run build   # automatically runs bun run assets:bootstrap first
```

Bun + network access to the pinned CC0 source mirrors are now required by the
standard production build; a failed/modified download fails the build instead
of silently shipping a procedural-only world.

## Setup & Commands

```bash
# Install dependencies
npm install

# Run development server (http://localhost:3000)
npm run dev

# Run TypeScript typecheck
npm run lint

# Run Vitest unit test suite
npm test

# Build production bundle
npm run build
```

---

## Hydrogen + Herdr — Plano de RPG jogável e referências visuais

A próxima etapa de desenvolvimento está documentada como uma vertical slice executável:
**Oakhaven como cidade medieval compacta + Whisperwood com dois tipos de monstros
+ missão completa, combate em tempo real e save/load**, preservando o mundo atual.

- **[Centro de produção e ordem de leitura](./docs/production/README.md)** — situação atual, plano e links.
- **[Prompt mestre para Antigravity Hydrogen](./docs/production/HYDROGEN_MASTER_PROMPT.md)** — cole no agente para iniciar execução ou retomar após reinício.
- **[Backlog com IDs e subtarefas](./docs/production/TASKS.md)** — dependências, owners e Definition of Done.
- **[Galeria de referências visuais](./docs/visual-references/README.md)** e **[direção artística](./docs/visual-references/ART_DIRECTION.md)**.
- **[Catálogo de fontes, URLs e licenças dos assets](./docs/production/ASSET_SOURCES.md)**.
- **[Orquestração Herdr e recuperação](./docs/production/ORCHESTRATION.md)** e **[recovery](./docs/production/progress/RECOVERY.md)**.
- **[Estado persistente](./docs/production/progress/STATUS.json)** e **[log append-only](./docs/production/progress/JOURNAL.jsonl)**.

Antes de desenvolver, use `bun run assets:bootstrap` para instalar localmente os
18 GLBs selecionados; nenhum asset baixado está incorporado no Git. As tarefas
futuras no roadmap **não estão implementadas** até que os agentes concluam os
gates de código e QA visual. O log exige commits + push da branch para recuperação remota.

---

## Documentation

- [`docs/code-quality-review.md`](./docs/code-quality-review.md) — KISS/DRY/encapsulation audit, applied refactors and remaining trade-offs.
- [`docs/architecture.md`](./docs/architecture.md) — Engine architecture, fixed-timestep loop, Rapier 3D integration, `AnimationMixer`, and extension points.
- [`docs/world-design.md`](./docs/world-design.md) — Region map, landmark coordinates, sightlines, and road connectivity.
- [`docs/asset-pipeline.md`](./docs/asset-pipeline.md) — Blender normalization, `glTF-Transform` optimization, and installing external `.glb` packs.
- [`docs/THIRD_PARTY_ASSETS.md`](./docs/THIRD_PARTY_ASSETS.md) — Curated CC0/QAL asset packs, official URLs, and license verification notes.

---

## Known Limitations (Milestone 1)

- Binary GLB assets are intentionally not committed. A small Quaternius CC0 visual slice is installable with `bun run assets:bootstrap`; production deployment must run this before the build to bundle models.
- A single real-time enemy encounter is implemented as an experimental Milestone 2 preview. Complete enemy AI, action animations, dialogue trees, quests, and inventory remain future work.
- Software WebGL fallback automatically disables shadows/antialiasing and paces frames to keep headless/software browsers responsive.

---

## Milestone 2 Roadmap

1. **Real-Time Action Combat**: Polish the playable first skeleton encounter with real weapon/attack animations, collision-aware enemies, accurate directional blocking, and hit feedback.
2. **Enemies & Encounter AI**: Spawn `FUTURE_ENEMY_ARCHETYPES` (e.g., Hollowdeep Restless Guards) with patrol, aggro/leash radii, telegraphing, and hit reactions.
3. **NPCs, Dialogue & Quests**: Populate `FUTURE_NPC_ANCHORS` across Oakhaven Village and Highspire Keep with branching dialogue and landmark-driven quest objectives.
4. **Inventory, Equipment & Save/Load**: Add loot tables, weapon/armor socket attachment, and persistent save slots.
5. **External GLB Pack Upgrade**: Drop in optimized KayKit/Quaternius/Kenney `.glb` packs via `public/assets/installed-packs.json`.
