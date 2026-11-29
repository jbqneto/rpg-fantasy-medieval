# 3D Asset Pipeline — Vale of Eldermere

Vale of Eldermere runs out-of-the-box with calibrated procedural meshes and canvas PBR textures (`zero 404s`), and ships with a complete `AssetManifest` + `AssetManager` pipeline ready to drop in external `.glb` models from free CC0/QAL packs (KayKit, Quaternius, Kenney, Poly Haven, ambientCG).

## Directory Convention

Place optimized `.glb` assets under `public/assets/`:

```text
public/assets/
├── installed-packs.json              # Lists active manifest IDs to load at startup
├── characters/
│   ├── adventurer_hero.glb           # KayKit Adventurers (e.g., Rogue / Ranger / Knight)
│   └── skeleton_warrior.glb          # KayKit Skeletons (Milestone 2 enemy)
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
- Swaps **non-interactive cottages only** when `medieval_house_a` is available. The interactive tavern and blacksmith retain their procedural geometry; the existing cottage gameplay colliders remain authoritative.
- Upgrades up to 12 trees per species (`pine_tree`, `oak_tree`) while keeping the remaining forest as performant procedural `InstancedMesh` objects.
- Uses `skeleton_warrior_future` as the visual model for the first forest enemy if installed.

Imported assets are fit into the existing world footprints. Some assets may need manual orientation, scale, or collision adjustment in Blender. This is not a guarantee of correct silhouettes, door placement, or animation retargeting.

**Important:** Merely adding an asset ID to the JSON file is not sufficient. The corresponding licensed `.glb` file must physically exist at the manifest path. The project repository does not contain third-party model binaries.

## Texture & Material Guidelines
- Keep base albedo/color maps in `sRGB` and roughness/normal/metallic maps in linear space (handled automatically by `GLTFLoader`).
- Target `512x512` to `1024x1024` WebP textures for browser memory efficiency on ordinary laptops.
- Reuse materials across modular building kits and instanced foliage to keep draw calls low.
