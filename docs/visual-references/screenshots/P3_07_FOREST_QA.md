# P3-07 — Whisperwood Exploration & Combat QA (2026-11-29)

- **Build:** `agent/p1-combat` @ `02b5aad` (P3-03..P3-06), Vite dev server, `?qa`.
- **Browser:** Playwright Chromium 1248, **headed**, `--use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist`, viewport 1280×720.
- **Renderer:** `ANGLE (AMD, AMD Radeon Graphics (radeonsi renoir ACO), OpenGL ES 3.2)`: **real GPU**. Headless with the same flags falls back to SwiftShader, so it wasn't used.
- **Method:** route through the `__ELDERMERE_QA__.setPose` hook (teleport + aim); attacks with the real **F** key, block with a held **R**, pickup by proximity / **E**. Read-only measurements of state (enemies, loot, collision) through the engine reached via the React tree; no change to `src/`. The bot blocks whenever an engaged enemy within 4.5 m is in windup or lunge, and otherwise attacks the nearest enemy.

## Route

| # | Stop | Screenshot |
|---|---|---|
| 1 | Old Arch Bridge (safe zone) | ![](./2026-11-29-p3-07-01-bridge.png) |
| 2 | Safe-zone test: player at x = 11 (wading by the bridge) after pulling the Glade 1 stalker | ![](./2026-11-29-p3-07-02-safe-zone-from-town.png) |
| 3 | Glade 3: Hollowdeep Restless Guard, approached from the east (alone) | ![](./2026-11-29-p3-07-03-glade3-guard.png) |
| 4 | Skeleton mid-fight (180/240, impact sparks) | ![](./2026-11-29-p3-07-04-skeleton-fight.png) |
| 5 | Glade 1: Briar Stalker | ![](./2026-11-29-p3-07-05-glade1.png) |
| 6 | Glade 1 after the pickup | ![](./2026-11-29-p3-07-06-glade1-after-loot.png) |
| 7 | Glade 2 pack: stalker in windup (ring) + skeleton, "+ Healing Draught (+70 HP)" notice and "Eldermere Relic Iron ×1" counter | ![](./2026-11-29-p3-07-07-glade2-pack.png) |
| 8 | Mossgate Ruins | ![](./2026-11-29-p3-07-08-mossgate.png) |
| 9 | Respawn in Oakhaven after losing to the Glade 2 pack | ![](./2026-11-29-p3-07-09-respawn-town.png) |

## Combat

| Fight | Result | Time | Swings | Blocks | Player HP before → after |
|---|---|---:|---:|---:|---|
| Glade 3 guard (skeleton, alone) | ✅ defeated | 12.4 s | 12 | 11 | 272 → 206 |
| Glade 1 Briar Stalker (alone) | ✅ defeated | 9.3 s | 10 | 7 | 206 → 272 (potion) |
| Glade 2 stalker + skeleton + Mossgate skeleton | ⚠️ stalker defeated; 2 skeletons remaining when it hit 40 HP | n/a | 28 | 32 | 272 → 40 → defeat |

**Bus events recorded** (`enemyKilled` / `lootCollected`), in order: `glade3_guard` → `relic_iron` (count 1) · `glade1_stalker` → `healing_draught` (healed 70) · `glade2_stalker` → `briar_pelt` (count 1).

## Loot: single count, no softlock

| Item | Pickup | Effect | Retry (E + same spot) | Drops left |
|---|---|---|---|---|
| `relic_iron` (guard) | proximity | `questItems.relic_iron = 1` | still 1 | 0 |
| `healing_draught` (stalker 1) | proximity, automatic during the fight | +70 HP | n/a | 0 |
| `briar_pelt` (stalker 2) | proximity | `questItems.briar_pelt = 1` | still 1 | 0 |

- Game state after every pickup: `playing`. Movement afterwards: **W** moved 4.2 m.
- **Defeat → respawn:** respawn notice shown, player in Oakhaven (-24, 54) with full HP/stamina, state `playing`, **`questItems` kept** (`relic_iron 1, briar_pelt 1`), no drop duplicated (0 drops on the ground), the 5 enemies back at their spawns (designed behaviour).

## Safe zone and clipping

- **Safe zone:** the Glade 1 stalker engaged (`engaged=true`), then the player crossed to x = 11. Over 8 s: no enemy engaged, **minimum enemy x = 47.8** (well east of x = 14). The leash (22 m from the spawn) drops pursuit long before the clamp at x = 14, which is covered by the unit test.
- **Clipping (103 samples during fights):** enemy Y vs ground (`getGroundInfo`) **max error 0.000 m**; player **0 m** of penetration.
- **⚠️ Enemy penetration max 0.30 m:** the source is the **`mossgate_skeleton` spawn at (74, 14)**, which starts 0.30 m inside a Mossgate collider (`resolvePlayerXZ` pushes it to (73.7, 14), `hitWall=true`). It's only overlapped while idle at spawn; the first move pushes it out. **Fix:** move the spawn to around (73.4, 14) in `WHISPERWOOD_ENCOUNTERS`. The other 4 spawns have 0 m of overlap.

## Performance (real GPU, fixed camera pose, 2 s settle + 6 s sample)

| Location | Preset | FPS | Frame avg | Frame p95 | Draw calls | Triangles | Geometries | Textures |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Whisperwood (Glade 2) | Low | 58.9 | 16.97 ms | 16.7 ms | 389 | 273,931 | 504 | 90 |
| Whisperwood (Glade 2) | Medium | 59.8 | 16.74 ms | 16.7 ms | 904 | 528,376 | 504 | 92 |
| Whisperwood (Glade 2) | High | 59.9 | 16.70 ms | 16.7 ms | 1,184 | 611,489 | 504 | 92 |
| Mossgate Ruins | Low | 60.0 | 16.68 ms | 16.7 ms | 439 | 279,083 | 504 | 90 |
| Mossgate Ruins | Medium | 60.0 | 16.67 ms | 16.7 ms | 687 | 460,568 | 504 | 92 |
| Mossgate Ruins | High | 59.7 | 16.74 ms | 16.8 ms | 1,347 | 652,103 | 504 | 92 |

Screenshots of the measurement poses (medium): ![](./2026-11-29-p3-07-08-perf-whisperwood.png) ![](./2026-11-29-p3-07-09-perf-mossgate.png)

**Reading:** FPS is **capped by vsync at 60 Hz** (rAF), so it only shows there are no drops; it doesn't measure headroom. p95 ≤ 16.8 ms on every preset. Draw calls on High (1.2–1.35k) are 3× Low; that's the main risk for weaker GPUs/mobile. Measured with every enemy alive (before the fights).

## Findings (for the owners of `src/`)

1. **Glade 2 pulls 3–4 enemies at once.** The Glade 2 skeleton and the Mossgate skeleton are within each other's aggro radius (14 m), and the Glade 1 stalker follows into Glade 2 (leash 22 m). Since **player HP never regenerates** (only the one potion), the bot loses at that point even while blocking. Suggestions: reduce the stalker's leash (around 14 m), pull the Mossgate skeleton away (or aggro around 9 m), or add slow out-of-combat HP regen.
2. **Auto-pickup wastes the potion:** in an earlier run the `healing_draught` was picked up at 268/272 HP (healed 4) because the stalker died within 1.1 m. Suggestion: don't auto-pick potions at full HP (E only), or keep them in an inventory.
3. **The swing hits the nearest enemy in the arc:** in a pack, the player can't choose the target (in Glade 2 the hits went to the stalkers before the skeleton). This is the expected behaviour, but it makes skeletons in groups slow to kill.
4. **`mossgate_skeleton` spawn inside a collider** (0.30 m), see Clipping.
5. **HUD:** the region banner ("Mossgate Ruins") covers the enemy HP bar at the top of the screen when entering the region mid-fight (screenshot 7).
6. Console: 2 × `404` (resource not identified; every GLB loaded) + the existing `PCFSoftShadowMap` warning. No page errors.

## Not covered

- FPS above 60 (vsync) / GPU headroom; a weaker GPU or mobile.
- Bridge and cliff were checked visually and by the player-penetration samples (0 m), not exhaustively by walking along the edge.
- A real player's mouse aim (the bot aims by teleport and yaw).
