import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fitModelToBounds } from '../assets/ModelPlacement';

describe('fitModelToBounds', () => {
  it('fits oversized geometry within a footprint and rests on the floor', () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(8, 10, 6));
    mesh.position.set(3, 8, -5);
    expect(fitModelToBounds(mesh, { maxWidth: 4, maxDepth: 4, maxHeight: 6 })).toBe(true);
    const box = new THREE.Box3().setFromObject(mesh);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    expect(size.x).toBeLessThanOrEqual(4.001);
    expect(size.z).toBeLessThanOrEqual(4.001);
    expect(size.y).toBeLessThanOrEqual(6.001);
    expect(box.min.y).toBeCloseTo(0);
    expect(center.x).toBeCloseTo(0);
    expect(center.z).toBeCloseTo(0);
    mesh.geometry.dispose();
  });

  it('scales trees to the intended height and rejects empty assets', () => {
    const tree = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 8));
    expect(fitModelToBounds(tree, { targetHeight: 8 })).toBe(true);
    expect(new THREE.Box3().setFromObject(tree).getSize(new THREE.Vector3()).y).toBeCloseTo(8);
    expect(fitModelToBounds(new THREE.Group(), { targetHeight: 8 })).toBe(false);
    tree.geometry.dispose();
  });
});
