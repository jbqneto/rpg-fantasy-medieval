# AGENTS.md — instructions for AI coding agents (Hydrogen, Codex, Claude, Hermes)

This is an existing **TypeScript + Three.js + Rapier** real-time medieval fantasy RPG called **Vale of Eldermere**. Preserve the actual world and gameplay; do not replace it with a clean scaffold, a 2D game, a turn-based prototype or a different engine.

## Mandatory reading before changes

1. [Production index](docs/production/README.md)
2. [World and gameplay scope](docs/production/WORLD_AND_GAMEPLAY.md)
3. [Roadmap](docs/production/ROADMAP.md) and [task IDs](docs/production/TASKS.md)
4. [Visual references](docs/visual-references/README.md) and [art direction](docs/visual-references/ART_DIRECTION.md)
5. [Asset sources and licenses](docs/production/ASSET_SOURCES.md)
6. [Acceptance criteria](docs/production/ACCEPTANCE.md)
7. [Orchestration](docs/production/ORCHESTRATION.md), [recovery](docs/production/progress/RECOVERY.md) and [current status](docs/production/progress/STATUS.json).

After context loss or reboot, read these documents, `git status`, recent commits, worktrees and the latest `JOURNAL.jsonl` events **before** generating a new plan or editing. The log and remote commits supersede chat recollection.

## Product rules

- MVP: existing world + compact, playable **Oakhaven city** + connected **Whisperwood forest** containing **two distinct monster types**, **3–5 encounters**, one complete city→forest→city quest and local save/load.
- Keep current **Oakhaven Approach, Oakhaven, Old Arch Bridge, Whisperwood, Mossgate Ruins, Highspire Keep, Hollowdeep Cavern, Mirror Tarn, Sunken Watch**.
- Combat stays **real-time third-person**; preserve WASD/sprint/jump, `F`/LMB attack, `R`/RMB block, `Q` dodge, `E` interact.
- Aim for polished **stylized grounded** visual quality. Skyrim is only an atmospheric/quality reference, **not an asset source** and not a commitment to full AAA scale.
- Prefer documented Quaternius Standard CC0 packs; inspect the exact ZIP license before use. Do not commit external raw assets of uncertain licensing or hidden keys.

## Engineering rules

- KISS, DRY when justified, clear ownership and encapsulation, high cohesion/low coupling. Keep `GameEngine` as orchestration, game rules separate from render, UI typed via `HudTypes`; use existing asset pipeline.
- Never change architecture en masse or introduce ECS, navmesh, rendering framework, state library, external platform or new paid service without evidence/explicit need.
- Rapier + analytical terrain collision remains hybrid; treat as a risk, not a license to rewrite physics blindly.
- Tests only for **essential gameplay rules and critical risks**, update existing tests when behavior changes; manual visual/browser QA is mandatory for camera/collision/lighting/animations/performance.
- For every completed code slice: `bun run lint && bun run test && bun run build`, plus real browser test for relevant gameplay changes.
- Never claim an asset is installed just because its ID is present in `AssetManifest`. Local bootstrap: `bun install && bun run assets:bootstrap && bun run dev`.

## Multiagent operations and continuity

- **Hydrogen/orchestrator** is the sole writer of `docs/production/progress/JOURNAL.jsonl`, `STATUS.json`, `DECISIONS.md`.
- Workers use separate worktrees and branches; **two code workers max initially**; do not edit each other's files concurrently.
- Every task has ID `P0-01`…`P6-04`, dependencies, allowed files, acceptance and evidence; see TASKS.md.
- Record before starting, after finishing or blocking with `node scripts/agents/checkpoint.mjs record --task ...`. A 'done' checkpoint needs **commit SHA and evidence**, then lead must commit/push progress files to the remote. A browser QA gate is required for 'verified' on visual tasks.
- If the PC reboots or tokens run out, **do not recreate completed tasks**. Read `docs/production/progress/RECOVERY.md`; run `node scripts/agents/checkpoint.mjs recover && node scripts/agents/checkpoint.mjs status`; inspect local diff and remote SHA.
- Never `git reset --hard`, `git clean -fd`, force push, merge to main, publish deployment or expose credentials without explicit authorization.

Start the next **unblocked** backlog item only after checking the journal and evidence. Short, demonstrable PRs beat large speculative rewrites.

[Master prompt](docs/production/HYDROGEN_MASTER_PROMPT.md) · [Worker prompts](docs/production/WORKER_PROMPTS.md)
