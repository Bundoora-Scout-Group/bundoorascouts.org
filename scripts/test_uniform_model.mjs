import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShirt } from '../assets/js/uniform-model.js';

const { shirt, neckerchief } = buildShirt();

test('the only open edges on the torso are at the neck and the hem', () => {
  const { index, attributes } = shirt.getObjectByName('Shirt body').geometry;
  const edges = new Map();
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j);
      const b = index.getX(i + (j + 1) % 3);
      const key = [Math.min(a, b), Math.max(a, b)].join(',');
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  for (const [key, count] of edges) {
    if (count === 2) continue;
    const [a, b] = key.split(',').map(Number);
    const row = attributes.uv.getY(a);
    assert.equal(count, 1);
    assert.ok((row === 0 || row === 1) && row === attributes.uv.getY(b), 'Open seam at ' + key);
  }
});

test('both leather strands meet at the join of the woggle', () => {
  const strands = neckerchief.children.filter(mesh => mesh.name === 'Woggle');
  assert.equal(strands.length, 2);
  for (const { geometry } of strands) {
    const { position, normal } = geometry.attributes;
    const ring = geometry.parameters.radialSegments + 1;
    for (const attribute of [position, normal]) {
      const data = attribute.array;
      assert.deepEqual(data.slice(0, ring * 3), data.slice(-ring * 3));
    }
  }
});

test('the scarf roll clears the opening at the back of the collar', () => {
  const points = neckerchief.getObjectByName('Scarf roll').geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    if (z < 0) assert.ok(Math.hypot(x / 7.65, z / 7.15) > 1, 'Scarf intersects neckline');
  }
});
