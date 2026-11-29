#!/usr/bin/env node
/**
 * Install a pinned selection of Quaternius Standard CC0 environment assets.
 *
 * Preferred upstream author downloads:
 *  - https://quaternius.itch.io/medieval-village-megakit
 *  - https://quaternius.itch.io/stylized-nature-megakit
 *
 * The curated GLB copies are served from a public game project (NOT Quaternius'
 * official CDN). We pin its exact commit and verify the Git blob SHA-1 of EVERY
 * downloaded model and LICENSE file. Nothing executes from that repository.
 *
 * GitHub Apps cannot push binary blobs in this project's editor, so developers
 * run this script locally and commit the installed public/assets/ GLBs as desired.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE_COMMIT = '214dec451d66358af7be4df42ad44c9bdf0a8cb8';
const MIRROR_BASE =
  `https://raw.githubusercontent.com/parrisdigital/repo-magical-kingdom/${SOURCE_COMMIT}/public/assets/world/quaternius`;

export const QUATERNIUS_FILES = Object.freeze([
  {
    id: 'pine_tree', collection: 'nature', source: 'Pine_1.glb',
    target: 'vegetation/pine_tree.glb',
    gitSha: 'c15073ef4d89c0eba377d4970a4c2785a5f55b7',
  },
  {
    id: 'oak_tree', collection: 'nature', source: 'CommonTree_1.glb',
    target: 'vegetation/oak_tree.glb',
    gitSha: '194718b2ba6c2bb79002a03f4b0bb933e63c269d',
  },
  {
    id: 'quaternius_rock', collection: 'nature', source: 'Rock_Medium_1.glb',
    target: 'props/quaternius/rock.glb',
    gitSha: 'a9654da414ac1237b2e57f4e37bba09a1969e',
  },
  {
    id: 'quaternius_bush', collection: 'nature', source: 'Bush_Common.glb',
    target: 'props/quaternius/bush.glb',
    gitSha: '71c579ea952aa6a73ba4990a64d27eb6af424875',
  },
  {
    id: 'quaternius_fern', collection: 'nature', source: 'Fern_1.glb',
    target: 'props/quaternius/fern.glb',
    gitSha: '6702575ea3eb8a5ef5c02f6287e729ef0c509b',
  },
  {
    id: 'quaternius_wagon', collection: 'medieval', source: 'Prop_Wagon.glb',
    target: 'props/quaternius/wagon.glb',
    gitSha: '6cf1dedf2205deae7beb315afceabb690b32a993',
  },
  {
    id: 'quaternius_vine', collection: 'medieval', source: 'Prop_Vine1.glb',
    target: 'props/quaternius/vine.glb',
    gitSha: '42abec169a96129b1a80036b4d639ca9c109b82c',
  },
]);

const LICENSE_FILES = Object.freeze([
  {
    source: 'Medieval_Village_MegaKit_Standard_LICENSE.txt',
    gitSha: '442f8f4af6c1fc6bc21bee6387c14bad0945bf3b',
    target: 'medieval-village-standard-LICENSE.txt',
  },
  {
    source: 'Stylized_Nature_MegaKit_Standard_LICENSE.txt',
    gitSha: 'd0fefddda140cd5892813f0387d038c78bc7af1',
    target: 'stylized-nature-standard-LICENSE.txt',
  },
]);

export function gitBlobSha(bytes) {
  const contents = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  return createHash('sha1')
    .update(`blob ${contents.length}\0`)
    .update(contents)
    .digest('hex');
}

export function assertVerifiedAsset(bytes, expectedSha, requireGlb = true) {
  const actual = gitBlobSha(bytes);
  if (actual !== expectedSha) {
    throw new Error(`Source integrity mismatch (expected ${expectedSha}, got ${actual})`);
  }
  if (requireGlb) {
    if (bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'glTF' ||
        bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) {
      throw new Error('Invalid binary glTF 2.0 header/length');
    }
  }
}

async function downloadPinned(relative, expectedSha, isModel) {
  const response = await fetch(`${MIRROR_BASE}/${relative}`, {
    signal: AbortSignal.timeout(45000),
    headers: { 'User-Agent': 'ValeOfEldermere-Asset-Installer/1.0' },
  });
  if (!response.ok) {
    throw new Error(`Download failed: ${relative} (HTTP ${response.status})`);
  }
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > 12_000_000) throw new Error(`Unexpectedly large asset: ${relative}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 12_000_000) throw new Error(`Unexpectedly large asset: ${relative}`);
  assertVerifiedAsset(bytes, expectedSha, isModel);
  return bytes;
}

async function atomicWrite(destination, bytes) {
  await mkdir(path.dirname(destination), { recursive: true });
  const temporary = `${destination}.partial`;
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function installAssets() {
  const assetRoot = path.join(ROOT, 'public/assets');
  const manifestPath = path.join(assetRoot, 'installed-packs.json');

  // Verify source licenses BEFORE installing the first 3D model.
  for (const license of LICENSE_FILES) {
    const bytes = await downloadPinned(
      `licenses/${license.source}`, license.gitSha, false,
    );
    if (!bytes.toString('utf8').includes('CC0 1.0 Universal')) {
      throw new Error(`Source does not declare CC0: ${license.source}`);
    }
    await atomicWrite(path.join(assetRoot, 'licenses/quaternius', license.target), bytes);
    console.log(`Verified license: ${license.source}`);
  }

  for (const file of QUATERNIUS_FILES) {
    const destination = path.join(assetRoot, file.target);
    let bytes;
    try {
      bytes = await readFile(destination);
      assertVerifiedAsset(bytes, file.gitSha);
      console.log(`Already verified: ${file.id}`);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        // Do not silently overwrite user-modified assets or corrupted downloads.
        throw error;
      }
      bytes = await downloadPinned(`${file.collection}/${file.source}`, file.gitSha, true);
      await atomicWrite(destination, bytes);
      console.log(`Installed ${file.id} (${(bytes.length / 1024).toFixed(0)} KiB)`);
    }
  }

  // Enable IDs only when every required asset has passed integrity checks.
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (!Array.isArray(manifest.installed)) throw new Error('Invalid installed-packs.json');
  const installed = new Set(manifest.installed);
  for (const file of QUATERNIUS_FILES) installed.add(file.id);
  manifest.installed = [...installed].sort();
  await atomicWrite(manifestPath, Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));
  console.log(`Activated ${QUATERNIUS_FILES.length} Quaternius visuals in installed-packs.json`);
}

function selfTest() {
  const sample = Buffer.from('hello');
  if (gitBlobSha(sample) !== 'b6fc4c620b67d95f953a5c1c1230aaab5db5a1b0') {
    throw new Error('Git blob hash fixture failed');
  }
  try {
    assertVerifiedAsset(sample, gitBlobSha(sample));
    throw new Error('Expected GLB header validation to fail');
  } catch (error) {
    if (!String(error).includes('Invalid binary glTF')) throw error;
  }
  if (new Set(QUATERNIUS_FILES.map((f) => f.id)).size !== QUATERNIUS_FILES.length) {
    throw new Error('Duplicate asset IDs');
  }
  console.log('Asset installer integrity self-test passed');
}

const invokedDirectly = process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const options = process.argv.slice(2);
  if (options.includes('--self-test')) selfTest();
  else if (options.includes('--list')) {
    for (const file of QUATERNIUS_FILES) {
      console.log(`${file.id}: ${file.collection}/${file.source} => ${file.target}`);
    }
  } else if (options.length > 0) {
    console.error('Usage: node scripts/assets/install-quaternius.mjs [--list|--self-test]');
    process.exitCode = 1;
  } else {
    await installAssets();
  }
}
