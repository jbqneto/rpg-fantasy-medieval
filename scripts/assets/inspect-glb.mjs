import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const defaults = [
  'public/assets/characters/adventurer_hero.glb',
  'public/assets/characters/skeleton_warrior.glb',
];
const files = process.argv.slice(2).length > 0 ? process.argv.slice(2) : defaults;
let failed = false;

for (const input of files) {
  try {
    const bytes = await readFile(resolve(input));
    if (bytes.toString('ascii', 0, 4) !== 'glTF') throw new Error('not a binary GLB');
    const chunkSize = bytes.readUInt32LE(12);
    const chunkType = bytes.toString('ascii', 16, 20);
    if (chunkType !== 'JSON') throw new Error('missing GLB JSON chunk');
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + chunkSize));
    const names = (gltf.animations ?? []).map((a) => a.name ?? '(unnamed)');
    const meshes = gltf.meshes?.length ?? 0;
    if (meshes === 0) throw new Error('GLB contains no meshes');
    console.log(`${input}: ${meshes} meshes; ${names.length} animation clips`);
    if (names.length > 0) console.log(`  clips: ${names.slice(0, 30).join(', ')}`);
    if (names.length === 0 && input.includes('/characters/')) {
      console.warn(`  warning: character is static; runtime keeps procedural animation fallback`);
    }
  } catch (error) {
    console.error(`${input}: ${error.message}`);
    failed = true;
  }
}
if (failed) process.exitCode = 1;
