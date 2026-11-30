# Responsive display strategies — Vale of Eldermere

## Objective

Use a lightweight, touch-first profile on mobile devices, and a more complete HUD
and graphics preset on desktop **without duplicating the game engine**.

The Strategy pattern is implemented with two immutable objects in
`src/ui/displayStrategy.ts`. Selection occurs in a pure function based on
**input capability and viewport**, not user-agent strings. React observes
resizing/orientation via `src/ui/useDisplayStrategy.ts`; the same strategy is
passed to `GameEngine` without remounting WebGL on changes.

| Property | Mobile strategy | Desktop strategy |
|---|---|---|
| Input condition | Touch/coarse pointer + mobile layout | Keyboard/mouse or desktop-sized viewport |
| HUD | Compact HP/stamina; no compass/dock | Full combat bars, compass, expandable control dock |
| Controls | Touch joystick, sprint, jump, interact, attack, hold-block, dodge | WASD, Shift, Space, E, LMB/F, RMB/R, Q |
| Default quality | `low`: DPR cap 1, shadows off, reduced foliage/particles | `high`: higher DPR, shadows and more foliage |
| Quality menu | Available under **Menu** | Available in Pause and the bottom dock |

A narrow **mouse-only desktop** retains keyboard controls, even though its
viewport may be smaller than a tablet. A touch-first device or compact hybrid
uses the mobile strategy. Browser landscape changes update UI strategy and
graphics quality without replacing the scene.

### Mandatory landscape play on mobile

Mobile devices with a portrait viewport show `MobileLandscapeGate`: a fullscreen
Portuguese prompt, **"Vire o celular para jogar"**. The HUD, buttons and the
active 3D gameplay are blocked until the device is horizontal. The same
`useDisplayStrategy` hook tracks changes using resize, orientationchange and
pointer-capability events. Rotating back to landscape **immediately clears the
gate** without reloading the scene or resetting the character. Desktop users
are never gated merely because their browser window is tall/narrow.

`GameEngine.setOrientationBlocked()` suspends physics/combat/visual frames,
clears virtual inputs, exits pointer lock and prevents interaction while the
gate is shown. It does **not** transition the game state machine into `paused`:
a player who intentionally opened Pause remains paused after rotating.

**Why not force the screen API?** Web browsers do not universally allow
`screen.orientation.lock('landscape')`; it can require fullscreen/PWA support
or be rejected outright. A responsive, accessible gate guarantees landscape
*gameplay* regardless of that API. The user must physically turn the device
(or enable device auto-rotation).

### Manual graphic settings are respected

The user can change quality from the pause menu or desktop dock. When a valid
`eldermere_quality` value exists in localStorage, it overrides device defaults
and survives resizing. When nothing is saved, the active strategy supplies the
default, so mobile begins at low and desktop at high. The existing generic
`loadGamePreferences()` API retains its medium fallback for legacy callers.

### Touch gameplay contract

- Joystick: move relative to camera; auto-resets on release.
- Correr: toggle sprint.
- Pular: jump once.
- Atacar: same underlying `tryAttack` as desktop click/F.
- Defender: **hold** to block; release on pointer up/cancel/lost capture,
  unmount, pause or window blur. Same stamina/block rules as keyboard/R.
- Esquivar: same underlying `tryDodge` as keyboard/Q.
- Inspecionar/Abrir/Fechar: contextual interaction.
- Pausing/lore hides touch controls and clears virtual movement/blocking.

`CombatSystem` still owns hit/stamina/dodge rules. Neither HUD strategy
duplicates gameplay behavior.

### Build behavior: CC0 GLBs mandatory

`bun run build` now executes `bun run assets:bootstrap` **first**, followed by
TypeScript checking and Vite bundling. Any bootstrap failure stops the build;
the production bundle cannot silently fall back to procedural models due to
missing pre-downloaded assets.

```bash
bun install --frozen-lockfile
bun run build       # downloads/verifies 18 pinned GLBs before tsc and Vite
bun run dev         # normal dev startup: bootstrap manually first if needed
```

All build environments (including CI, AI Studio and other hosts) must have **Bun**
and network access to the pinned source mirrors. Existing manually modified GLBs
are intentionally not overwritten without `--force`; the build then fails
and reports the integrity mismatch. Source hashes/licensing remain in
`scripts/assets/bootstrap-quaternius.mjs`.

The main CI runs the standard build and verifies that `dist/` contains
the real character, skeleton and vegetation GLBs and installed manifest IDs.
The visual-assets workflow uses the same standard build instead of running
bootstrap twice.

### Manual QA required before merge

1. **Android portrait and landscape:** portrait shows only the full-screen
   rotation instruction; gameplay/input is suspended. Rotate to landscape,
   confirm automatic unlock without WebGL reload; touch joystick,
   attack/block/dodge, context interaction and pause/resume work with no
   desktop dock or compass. Rotate portrait during an active fight and
   confirm physics stops; rotate back and confirm progress continues.
   Check that a game already paused stays paused across rotation.
2. **Desktop 1080p:** mouse/keyboard controls, detailed HUD, desktop dock,
   full compass, initial high quality if unset.
3. **Hybrid / DevTools narrow window:** mouse-only narrow windows still use
   desktop inputs; touch input on compact viewport uses touch controls.
4. **Preset overrides:** set quality to medium, rotate and refresh; user setting
   stays selected. Remove stored quality, refresh: device default returns.
5. **Build:** run from clean clone with Bun+network and confirm included GLBs;
   purposely break asset source or integrity locally and confirm build fails.
6. **Performance:** measure FPS/draw calls and tune quality presets if
   high defaults overwhelm the target desktop/iGPU.

Automated tests cover strategy decisions, saved-quality precedence and virtual
block/sprint reset. Pixel-perfect layout, real touch events and WebGL quality
still require manual browser/device validation.

See [asset pipeline](./asset-pipeline.md), [game architecture](./architecture.md).
