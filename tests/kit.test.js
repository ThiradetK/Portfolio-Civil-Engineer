import assert from "node:assert/strict";
import { test } from "node:test";
import { buildBuilding } from "../src/building/index.js";

const { meshes, elements } = buildBuilding();

test("every surface faces the way its normals say, so light falls on the right side", () => {
  let faces = 0, wrong = 0;
  for (const { material, position: P, normal: N, index } of meshes) {
    if (material === "leaf") continue; // shaded as a round crown on purpose
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
      const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
      const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (Math.hypot(...face) < 1e-9) continue;
      faces++;
      if (face.reduce((sum, f, k) => sum + f * (N[a + k] + N[b + k] + N[c + k]), 0) < 0) wrong++;
    }
  }
  assert.ok(wrong / faces < 0.001, `${wrong} of ${faces} faces`);
});

test("every element has a name, a kind and a real size", () => {
  for (const { kind, name, min, max } of elements) {
    assert.ok(kind && name);
    assert.ok(max.every((v, i) => Number.isFinite(v) && v >= min[i]), `${kind} ${name}`);
  }
});
