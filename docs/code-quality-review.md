# Code-quality review — cohesion, coupling and reuse

Reviewed against the current implementation of the *Vale of Eldermere* exploration and experimental real-time combat.

## Decisions applied

| Principle | Before | Change |
| --- | --- | --- |
| **KISS** | Building every part of the world within one >1,000-line architecture file | Split by game-world responsibility: castle, village, landmarks and small reusable geometric primitives; keep a compatibility barrel for callers |
| **DRY** | Each imported GLB consumer repeated bounding-box validation, fitting and grounding | Shared `assets/ModelPlacement.ts` with deterministic, tested fitting |
| **Smart reuse** | Game/React HUD directly depended on the large `GameEngine` module for types | `ui/HudTypes.ts` supplies a small typed data contract; `CombatHud` owns the combat presentation |
| **Encapsulation** | Combat system owned enemy meshes, animation FX, gameplay cooldowns and AI | `combat/CombatSystem` now owns state/rules; `rendering/CombatVisuals` owns meshes, visual effects and GPU cleanup |
| **Low coupling** | `CombatSystem` required a `THREE.Scene` and handled GPU resources | Combat accepts a narrow world collision contract; only `GameEngine` orchestrates it with `CombatVisuals` |
| **High cohesion** | GameEngine implemented three local-storage readers and three independent writes | `config/gamePreferences.ts` handles persistence, defaults and sensitivity bounds |
| **Pragmatic tests** | No test for imported model dimension handling or combat invulnerability | Added tests for asset bounds, preferences and essential block/dodge rules |

## Architectural ownership

- `core/GameEngine.ts`: lifecycle and orchestration only. It wires subsystems, input actions and HUD snapshots. Avoid adding geometry or new combat rules here.
- `combat/CombatSystem.ts`: real-time combat state, enemy pursuit, hit resolution and respawn logic. Render-independent.
- `rendering/CombatVisuals.ts`: procedural/GLB enemy model, attack slash and visual feedback. No damage calculation.
- `world/ArchitecturePrimitives.ts`: tiny reusable low-level mesh constructors.
- `world/CastleBuilder.ts`, `VillageBuilder.ts`, `LandmarkBuilders.ts`: cohesive location-specific world geometry.
- `world/ArchitectureBuilders.ts`: stable re-export only; existing imports remain valid.
- `ui/HudTypes.ts`: data boundary between engine and React.
- `ui/CombatHud.tsx`: presentational health/stamina/enemy bars.
- `assets/ModelPlacement.ts`: reusable GLB validation and fitting.
- `config/gamePreferences.ts`: browser storage only.

## Validation and regression policy

The GitHub Actions workflow runs strict TypeScript checks, gameplay tests and a production build. Only key invariants are unit tested. Visual/UI changes are best validated with actual browser tests, not dozens of brittle snapshot tests.

Manual QA is still required for:

1. Third-person camera and bridges/stairs/tavern collision.
2. Imported GLB orientation/rigging, cottage collision footprints and tree pivot alignment.
3. Real-time skeleton attack/block/dodge hit timing, feedback and respawn.
4. GPU/CPU performance on a laptop, particularly tree replacement and shadow presets.

## Outstanding trade-offs / deliberately not refactored

- **Physics:** `CollisionSystem` still supplements Rapier for terrain/deck elevation; unification needs a focused gameplay migration with interactive collision tests, not a cosmetic refactor.
- **Enemy AI:** the first encounter uses simple direct chasing. Introduce a navmesh/pathfinder only once obstacles and multiple enemy types justify it.
- **UI:** `HudOverlay` is still comparatively large. Split other sections *only when* they gain independent state/behavior; avoid creating one component per decorative element.
- **Assets:** no third-party GLB files are bundled. The runtime retains procedural fallbacks until licensed files are installed.
- **Combat animations:** no finished weapon rigging or enemy skeletal retargeting yet; visual validation is pending.
- **Dependencies:** package/lock cleanup can be addressed as its own change, avoiding untested lockfile drift.

> Refactoring is not measured by the number of classes or files. The goal is to make change safer, keep rules independently testable, and avoid premature abstraction.
