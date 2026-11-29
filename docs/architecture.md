# Architecture — Vale of Eldermere

Vale of Eldermere is structured as a modular, framework-agnostic 3D action RPG engine written in strict TypeScript on top of Three.js and Rapier 3D (`@dimforge/rapier3d-compat`), paired with a thin React + Tailwind HUD shell.

## Architectural Principles

1. **Decoupled Simulation & Rendering**:
   - Physics and kinematic player movement execute inside `FixedStepAccumulator` (`src/core/GameLoop.ts`) at a fixed `1/60s` step (`FIXED_TIMESTEP`), preventing tunneling and framerate-dependent jump heights.
   - Skeletal animation (`THREE.AnimationMixer` via `CharacterAnimator`), camera smoothing, lighting, water, and world animations execute on variable render delta (`onRenderUpdate`).
2. **Explicit Game State Machine**:
   - `GameStateMachine` (`src/core/GameStateMachine.ts`) governs all lifecycle transitions: `loading -> playing <-> paused` and `playing <-> inspecting`.
   - Pausing (`Esc`) freezes the fixed simulation loop while keeping the viewport live so lighting, quality, and sensitivity changes preview immediately.
3. **Hybrid Rapier 3D + Analytical Collision Safety**:
   - `PhysicsWorld` (`src/physics/PhysicsWorld.ts`) initializes Rapier 3D WASM asynchronously, constructs a `KinematicCharacterController` with slope climbing, autostep, ground snapping, and wall sliding, and mirrors every world structure/prop collider from `CollisionSystem` using explicit bitmask layers (`src/physics/CollisionLayers.ts`).
   - `CollisionSystem` retains spatial-hash lookup for continuous heightfield/deck elevation (bridge arch, tavern floor, cavern interior), camera line-of-sight clamping, valley rim & deep-water bank constraints, and acts as an automatic fallback if WASM is unavailable.
   - Dynamic colliders (such as the hinged Tavern front door) toggle cleanly in both Rapier and `CollisionSystem` via `setColliderEnabled(id, enabled)`.
4. **Asset Abstraction & Zero-404 Progressive Enhancement**:
   - `AssetManifest` (`src/assets/AssetManifest.ts`) declares external licensed GLB/glTF packs (KayKit, Quaternius, Kenney) with scale normalization and license metadata.
   - `AssetManager` (`src/assets/AssetManager.ts`) reads `/assets/installed-packs.json` at startup, loads only installed `.glb` assets with `GLTFLoader` + `SkeletonUtils.clone`, reports progress, and falls back to the built-in procedural meshes with zero 404 console errors.
5. **Action RPG Extension Readiness**:
   - `WorldEventBus` and `GameplayExtensionRegistry` (`src/core/EventBus.ts`) expose typed events (`regionEntered`, `interactableActivated`, `playerLanded`, `playerCollision`) for Milestone 2 systems (quests, NPCs, combat, inventory).
   - `CameraControllerContract` (`src/camera/ThirdPersonCamera.ts`) enables swapping in an optional first-person camera later without touching `GameEngine` or `PlayerController`.
   - `CombatContracts` (`src/combat/CombatContracts.ts`) defines pure, framework-agnostic attributes, derived stats, weapons, damage/armor/blocking rules, and enemy archetype contracts tested in Vitest.

## Module Layout

```text
src/
├── assets/
│   ├── AssetManifest.ts       # External GLB/glTF manifest & schema validator
│   └── AssetManager.ts        # GLTFLoader template cache & SkeletonUtils cloning
├── camera/
│   └── ThirdPersonCamera.ts   # Collision-aware orbit camera + CameraControllerContract
├── combat/
│   └── CombatContracts.ts     # Pure action RPG stats, weapons, damage & enemy contracts
├── config/
│   ├── constants.ts           # Tunable movement, camera, lighting & quality constants
│   └── worldData.ts           # Data-driven regions, roads, buildings, interactables, NPC anchors
├── core/
│   ├── CollisionSystem.ts     # Spatial-hash collider registry, decks, Rapier mirroring
│   ├── EventBus.ts            # Typed event bus & GameplayExtensionRegistry
│   ├── GameEngine.ts          # Top-level lifecycle, renderer, loop & HUD snapshots
│   ├── GameLoop.ts            # FixedStepAccumulator (60 Hz simulation + render alpha)
│   ├── GameStateMachine.ts    # loading | playing | paused | inspecting transitions
│   └── InputManager.ts        # Pointer lock + click-drag fallback + keyboard actions
├── physics/
│   ├── CollisionLayers.ts     # Rapier 3D collision group bitmasks
│   └── PhysicsWorld.ts        # Rapier 3D WASM world & KinematicCharacterController
├── player/
│   ├── CharacterAnimator.ts   # THREE.AnimationMixer 6-state crossfade state machine
│   ├── MovementMath.ts        # Pure camera-relative movement & locomotion resolvers
│   ├── PlayerController.ts    # Fixed-step kinematics + variable-rate visual sync
│   └── RangerModel.ts         # Hooded Ranger rig + external GLB swap mount
├── rendering/
│   ├── LightingSystem.ts      # RoomEnvironment IBL, player-anchored sun shadows, sky dome
│   ├── MaterialLibrary.ts     # PBR calibrated materials & animated emissives
│   └── ProceduralTextures.ts  # Offscreen canvas PBR albedo/roughness/bump maps
├── systems/
│   ├── AudioSystem.ts         # Procedural Web Audio wind, water, footsteps & chimes
│   └── InteractionSystem.ts   # Proximity interactables, region discovery & beacon rings
├── ui/
│   ├── CompassBar.tsx         # Horizon landmark compass
│   └── HudOverlay.tsx         # Thin HUD, Loading overlay, Pause Menu & Lore dialog
├── world/
│   ├── ArchitectureBuilders.ts# Keep, Village (with Tavern interior & Farm), Bridge, Ruins, Cavern
│   ├── EnvironmentProps.ts    # InstancedMesh trees, rocks, grass, lanterns & wisps
│   ├── Terrain.ts             # Deterministic alpine valley heightfield & road splines
│   ├── WaterSystem.ts         # Mirror Tarn lake, Silverbrook river & Highspire Falls
│   └── WorldBuilder.ts        # Scene assembly, door animation & quality scaling
└── __tests__/                 # Vitest unit tests for core simulation & RPG rules
```
