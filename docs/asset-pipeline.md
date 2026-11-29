# 3D Asset Pipeline — Vale of Eldermere

Vale of Eldermere runs out-of-the-box with calibrated procedural meshes and canvas PBR textures (`zero 404s`), and ships with a complete `AssetManifest` + `AssetManager` pipeline ready to drop in external `.glb` models from free CC0/QAL packs (KayKit, Quaternius, Kenney, Poly Haven, ambientCG).

## One-command Quaternius CC0 starter

Run `bun run assets:bootstrap` (or `npm run assets:bootstrap`) to download
**18 already-converted GLB files**. Every URL is pinned to a fixed public GitHub
commit and validated against the expected Git blob SHA-1. The installer checks
the binary GLB header, skips files already verified, refuses to overwrite locally
modified models without `--force`, and enables IDs only on complete success.

Sources are independent public mirrors of CC0 originals, with original author
Quaternius. See `scripts/assets/bootstrap-quaternius.mjs` for fixed URLs/hashes:
- Animated Knight / Animated Monster: https://github.com/ilrein/warptracker
- Medieval Village MegaKit / Stylized Nature MegaKit: https://github.com/parrisdigital/repo-magical-kingdom

Official pack pages and license references are listed in
`docs/THIRD_PARTY_ASSETS.md`. If a mirror disappears or an integrity check
fails, download the original Standard pack and convert a chosen model in Blender
instead of bypassing the verification.

Loaded IDs are bound to real game systems:
- `adventurer_hero` -> `RangerModel`, only when it has idle and locomotion clips
- `skeleton_warrior_future` -> `CombatVisuals` (GLB and embedded animations)
- `modular_wall`, `modular_window`, `modular_door` and roof modules -> `CottagePrefab` (only closed cottages)
- `pine_tree`, `pine_tree_alt`, `oak_tree`, `oak_tree_alt` -> `EnvironmentProps`
- `rock_medium_*`, `prop_*`, `flower_group` -> `WorldDecorations`

Production builds must execute the installer **before** `bun run build`.
The preview GitHub Actions workflow downloads the same pinned GLBs and
publishes its built `dist/`. Model orientation, modular joints, collision and
visual performance must still be inspected manually in the browser.

### Verified licensing and GLB decoding

The installer now also downloads and verifies the **CC0 Standard LICENSE.txt**
files for Medieval Village MegaKit and Stylized Nature MegaKit and preserves a
pinned character-source attribution/provenance note under
`public/assets/licenses/quaternius/`. All downloaded provenance files are
verified against their pinned Git blob hashes before models are enabled.
The authoritative author pages also identify the Animated Knight and Animated
Monster releases as CC0. File hashes prove the selected source bytes have not
changed, not independent copyright ownership.

Some curated GLBs are compressed with `EXT_meshopt_compression`:
`AssetManager` configures `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)`
so the browser can actually decode those files. If converting your own models
with Draco or KTX2 instead, add the corresponding loader support explicitly.

The `Verify licensed visual asset bootstrap` GitHub Actions workflow builds
with the **real downloaded GLBs** and publishes a downloadable
`eldermere-quaternius-visual-preview` artifact (`dist/`, 7-day retention).
CI verifies install integrity, model metadata, TypeScript and bundling; it does
**not** replace visual QA of animations, house joints, camera and collisions.

## Directory Convention

Place optimized `.glb` assets under `public/assets/`:

```text
public/assets/
├── installed-packs.json              # Lists active manifest IDs to load at startup
├── characters/
│   ├── adventurer_hero.glb           # Quaternius Animated Knight CC0 starter
│   └── skeleton_warrior.glb          # Quaternius Animated Monster CC0 starter
├── animations/
│   └── adventurer_locomotion.glb     # KayKit Character Animations / Mixamo clips
├── buildings/
│   ├── tavern.glb                    # Quaternius Medieval Village MegaKit
│   ├── house_a.glb                   # Kenney Fantasy Town Kit / Quaternius
│   └── dungeon_arch.glb              # KayKit Dungeon Pack
├── vegetation/
│   ├── pine_tree.glb                 # Quaternius Ultimate Stylized Nature / Kenney Nature
│   └── oak_tree.glb                  # Quaternius Ultimate Stylized Nature
└── props/
    └── supply_props.glb              # Quaternius Fantasy Props MegaKit
```

## Step-by-Step Normalization & Optimization

### 1. Download & Verify License
Download your chosen packs from the links in `docs/THIRD_PARTY_ASSETS.md` and check the bundled `LICENSE.txt` inside each ZIP (especially Quaternius packs, which distinguish CC0 vs. Quaternius Asset License).

### 2. Normalize in Blender (4.x+)
Before exporting to `.glb`:
- **Scale**: Ensure 1 Blender unit = 1 meter (`Adventurer ~1.8m tall`, `Doorway ~2.3m tall`).
- **Orientation**: Character faces `+Z` (Three.js forward convention) or configure `rotationOffsetY` in `src/assets/AssetManifest.ts`.
- **Origin / Pivot**: Place object origin at the bottom-center (`Z = 0` in Blender) so grounding aligns cleanly with terrain and decks.
- **Apply Transforms**: Press `Ctrl+A -> All Transforms` before exporting.
- **Export**: `File -> Export -> glTF 2.0 (.glb)`, enable `Include -> Punctual Lights` off, `Geometry -> Apply Modifiers` on, `Compression` handled in Step 3.

### 3. Optimize with `glTF-Transform`
Run `@gltf-transform/cli` to deduplicate buffers, prune unused nodes, compress textures to WebP, and weld vertices:

```bash
npx @gltf-transform/cli optimize input.glb public/assets/characters/adventurer_hero.glb \
  --texture-compress webp \
  --texture-size 1024 \
  --simplify false
```

For environment props and vegetation intended for `InstancedMesh`, keep triangle counts compact (`< 2,500 tris` per tree, `< 1,500 tris` per prop) and share material atlases where possible.

### 4. Register in `installed-packs.json`
Open `public/assets/installed-packs.json` and add the matching manifest IDs from `src/assets/AssetManifest.ts`:

```json
{
  "installed": [
    "adventurer_hero",
    "adventurer_animations"
  ]
}
```

At startup, `AssetManager` reads `installed-packs.json`, preloads only the listed `.glb` files, normalizes grounding, clones skinned characters safely via `SkeletonUtils.clone`, and binds clips automatically into `CharacterAnimator` (`THREE.AnimationMixer`).

## Runtime world replacement behavior

After installing the approved GLBs and listing their manifest IDs, the game:
- Swaps the playable character when `adventurer_hero` is available, with compatible animation clips.
- Assembles non-interactive cottages from Quaternius modular walls, window/door and roof modules when present; `medieval_house_a` remains a supported whole-house fallback. Interactive tavern/blacksmith and their colliders are preserved.
- Upgrades up to 12 trees per species with deterministic alternate silhouettes and a quality limit, while retaining instanced procedural background vegetation.
- Uses `skeleton_warrior_future` for the forest enemy including built-in clips when available.
- Adds authored wagon, fences, rocks and flower details through `WorldDecorations` with a simple wagon collider.

Imported assets are fit into the existing world footprints. Some assets may need manual orientation, scale, or collision adjustment in Blender. This is not a guarantee of correct silhouettes, door placement, or animation retargeting.

**Important:** Merely adding an asset ID to the JSON file is not sufficient. The corresponding licensed `.glb` file must physically exist at the manifest path. The project repository does not contain third-party model binaries.

## Texture & Material Guidelines
- Keep base albedo/color maps in `sRGB` and roughness/normal/metallic maps in linear space (handled automatically by `GLTFLoader`).
- Target `512x512` to `1024x1024` WebP textures for browser memory efficiency on ordinary laptops.
- Reuse materials across modular building kits and instanced foliage to keep draw calls low.
