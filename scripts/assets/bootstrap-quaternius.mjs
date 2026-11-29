/**
 * Deterministic, dependency-free installer for a SMALL CC0 Quaternius visual slice.
 *
 * The original downloads are from Quaternius. These pinned, transformed GLBs
 * were published by independent open-source projects; verify the Git blob hash
 * before exposing them to the game. This is not a package redistribution flow.
 * For production replacement, download official upstream packs and import them.
 *
 * Usage: bun run assets:bootstrap   (or node scripts/assets/bootstrap-quaternius.mjs)
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const assetDir = path.join(project, 'public/assets');
const mirrors = {
  world: {
    repo: 'parrisdigital/repo-magical-kingdom',
    commit: '214dec451d66358af7be4df42ad44c9bdf0a8cb8',
  },
  characters: {
    repo: 'ilrein/warptracker',
    commit: '71bbfbdfacd118196994b26da68eec1876d55c6b',
  },
};

// Paths are fixed and audited against the pinned source repository Git trees.
// Never resolve a URL provided by the caller; only allow-listed files can be fetched.
export const ASSETS = [
  ['adventurer_hero', 'characters', 'public/models/knight.glb', 'characters/adventurer_hero.glb', '38000ded705d6f1eb02235d1b74f36ca9ac65703'],
  ['skeleton_warrior_future', 'characters', 'public/models/skeleton.glb', 'characters/skeleton_warrior.glb', '614f88275a0def46d6e0be83efe5ed3755c43e91'],
  ['quaternius_sword', 'characters', 'public/models/sword.glb', 'props/sword.glb', 'd80d47cf6ac49ae72805ba992bccc2431dcfcbfc'],
  ['modular_wall', 'world', 'public/assets/world/quaternius/medieval/Wall_Plaster_Straight.glb', 'buildings/wall_plaster.glb', '8a9f1aba0c4f71c61199350d5978128fb7fd63a1'],
  ['modular_window', 'world', 'public/assets/world/quaternius/medieval/Wall_Plaster_Window_Wide_Round.glb', 'buildings/wall_window.glb', '7203dfa68ed722fc9b94975b195b46a060f074b6'],
  ['modular_door', 'world', 'public/assets/world/quaternius/medieval/Wall_Plaster_Door_Round.glb', 'buildings/wall_door.glb', '7545b58debd72cacc49d3c606af329c47d26cc8e'],
  ['modular_roof_small', 'world', 'public/assets/world/quaternius/medieval/Roof_RoundTiles_4x4.glb', 'buildings/roof_small.glb', '5a883fa428acd023caaae959bea8fbfe85c23ce6'],
  ['modular_roof_large', 'world', 'public/assets/world/quaternius/medieval/Roof_RoundTiles_6x8.glb', 'buildings/roof_large.glb', 'a77bc416f0eea7bbbe8e59fe8d4b3a92278167e9'],
  ['prop_wagon', 'world', 'public/assets/world/quaternius/medieval/Prop_Wagon.glb', 'props/wagon.glb', '6cf1dedf2205deae7beb315afceabb690b32a993'],
  ['prop_vine', 'world', 'public/assets/world/quaternius/medieval/Prop_Vine1.glb', 'props/vine.glb', '42abec169a96129b1a80036b4d639ca9c109b82c'],
  ['prop_fence', 'world', 'public/assets/world/quaternius/medieval/Prop_WoodenFence_Single.glb', 'props/fence.glb', 'bd36283fd60de9291ec3e6b82fd0b1a5c31d9739'],
  ['pine_tree', 'world', 'public/assets/world/quaternius/nature/Pine_1.glb', 'vegetation/pine_tree.glb', 'c15073ef4d89c0eba377d4970a4c2785a5f3e761'],
  ['pine_tree_alt', 'world', 'public/assets/world/quaternius/nature/Pine_2.glb', 'vegetation/pine_tree_alt.glb', 'ec6279b69df2c6b0bde815b1c4360f3b567d9947'],
  ['oak_tree', 'world', 'public/assets/world/quaternius/nature/CommonTree_2.glb', 'vegetation/oak_tree.glb', '39e4bb7473fa566e9bb3994b8144fb64b48c862c'],
  ['oak_tree_alt', 'world', 'public/assets/world/quaternius/nature/CommonTree_3.glb', 'vegetation/oak_tree_alt.glb', 'd3ab504e8f4c11f4b111e1f83cc446215e1e63d7'],
  ['rock_medium_a', 'world', 'public/assets/world/quaternius/nature/Rock_Medium_1.glb', 'vegetation/rock_medium_a.glb', 'a9654da414ac1237b2e57f4e37bba09c9a1969e2'],
  ['rock_medium_b', 'world', 'public/assets/world/quaternius/nature/Rock_Medium_2.glb', 'vegetation/rock_medium_b.glb', '2b02ecd56c33c3622f4cb77c68c80444c38133cd'],
  ['flower_group', 'world', 'public/assets/world/quaternius/nature/Flower_3_Group.glb', 'vegetation/flowers.glb', '71e8eb2d6f2d6c28f349f7452b59429cdae3c301'],
];

// Provenance is pinned like models. These texts record the authors' licensing
// declarations; integrity checks do not magically establish copyright ownership.
const PROVENANCE = [
  {
    mirrorKey: 'world',
    source: 'public/assets/world/quaternius/licenses/Medieval_Village_MegaKit_Standard_LICENSE.txt',
    destination: 'licenses/quaternius/medieval-village-standard-LICENSE.txt',
    sha: '442f8f4af6c1fc6bc21bee6387c14bad0945bf3b',
    marker: 'CC0 1.0 Universal',
  },
  {
    mirrorKey: 'world',
    source: 'public/assets/world/quaternius/licenses/Stylized_Nature_MegaKit_Standard_LICENSE.txt',
    destination: 'licenses/quaternius/stylized-nature-standard-LICENSE.txt',
    sha: 'd0fefddda140cd5892813f0387d038c78bc7af1a',
    marker: 'CC0 1.0 Universal',
  },
  {
    mirrorKey: 'characters',
    source: 'ASSETS.md',
    destination: 'licenses/quaternius/animated-character-source-NOTES.md',
    sha: '96418d6029a7f134739d165a944c6946eae1d5e5',
    marker: 'Quaternius Animated Knight Pack',
  },
];

function gitBlobSha(data) {
  return createHash('sha1').update(`blob ${data.byteLength}\0`).update(data).digest('hex');
}

async function install([id, mirrorKey, source, destination, sha]) {
  const existingFile = path.join(assetDir, destination);
  try {
    const existing = await readFile(existingFile);
    const digest = gitBlobSha(existing);
    if (digest === sha) {
      console.log(`  cached ${id}`);
      return id;
    }
    if (!process.argv.includes('--force')) {
      throw new Error(`${id}: local file differs from the curated CC0 version. Use --force to replace it.`);
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const mirror = mirrors[mirrorKey];
  const url = `https://raw.githubusercontent.com/${mirror.repo}/${mirror.commit}/${source}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error(`${id}: download HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = gitBlobSha(bytes);
  if (actual !== sha) {
    throw new Error(`${id}: integrity mismatch; expected Git blob ${sha}, got ${actual}`);
  }
  if (bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'glTF' ||
      bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) {
    throw new Error(`${id}: invalid binary glTF 2.0 header/length`);
  }
  const dest = path.join(assetDir, destination);
  await mkdir(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.download`;
  await writeFile(tmp, bytes);
  await rename(tmp, dest);
  console.log(`  installed ${id} (${(bytes.length / 1024).toFixed(0)} KB)`);
  return id;
}

async function verifyLicenseProvenance() {
  for (const record of PROVENANCE) {
    const mirror = mirrors[record.mirrorKey];
    const url = `https://raw.githubusercontent.com/${mirror.repo}/${mirror.commit}/${record.source}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(90_000) });
    if (!response.ok) throw new Error(`License provenance download HTTP ${response.status}: ${record.source}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 20_000 || gitBlobSha(bytes) !== record.sha) {
      throw new Error(`License provenance integrity failure: ${record.source}`);
    }
    if (!bytes.toString('utf8').includes(record.marker)) {
      throw new Error(`License declaration missing expected marker: ${record.source}`);
    }
    const destination = path.join(assetDir, record.destination);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, bytes);
    console.log(`  verified provenance ${record.source}`);
  }
}

async function main() {
  let installed = [];
  const manifestPath = path.join(assetDir, 'installed-packs.json');
  try {
    const previous = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (Array.isArray(previous.installed)) installed = previous.installed;
  } catch { /* first install */ }

  // Installation is deliberately atomic at the manifest level: never activate
  // an asset before its downloaded bytes have passed integrity validation.
  const successful = [];
  try {
    await verifyLicenseProvenance();
    for (const asset of ASSETS) {
      successful.push(await install(asset));
    }
  } catch (error) {
    console.error(`Bootstrap stopped: ${error.message}`);
    console.error('Already downloaded, verified files remain on disk but were not activated.');
    process.exitCode = 1;
    return;
  }

  const ids = [...new Set([...installed, ...successful])];
  await writeFile(manifestPath, JSON.stringify({
    version: '1.0.0',
    installed: ids,
  }, null, 2) + '\n');
  console.log(`Ready: ${successful.length} Quaternius GLBs verified and enabled.`);
}

if (process.argv.includes('--list')) {
  for (const [id, , source, destination] of ASSETS) console.log(`${id} <- ${source} => ${destination}`);
} else {
  await main();
}
