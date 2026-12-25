import assert from "node:assert/strict";
import { test } from "node:test";
import { ROOF } from "../src/building/plan.js";
import { STOREY_GAP, moveFor, stagger } from "../src/scene/explode.js";

const at = (more) => moveFor({ layer: "frame", storey: 2, out: [0, 0], ...more });

test("foundations, the site and pipes in the ground stay where they are", () => {
  for (const layer of ["ground", "site"]) assert.deepEqual(at({ layer }).move, [0, 0, 0]);
  assert.deepEqual(at({ layer: "plumbing", storey: 0, below: true }).move, [0, 0, 0]);
});

test("a storey rises as one piece: beams, slabs, walls and pipes by the same height", () => {
  const heights = ["frame", "slab", "facade", "interior", "plumbing"].map((layer) => at({ layer, out: [0, 1] }).move[1]);
  assert.deepEqual(new Set(heights), new Set([2 * STOREY_GAP]));
});

test("outer walls also move straight out of the face they close", () => {
  assert.ok(at({ out: [1, 0] }).move[0] > 1);
  assert.ok(at({ out: [-1, 0] }).move[0] < -1);
  assert.equal(at({ out: [1, 0] }).move[2], 0);
});

test("on the way no storey ever runs into the one above it", () => {
  for (let t = 0; t <= 1; t += 0.02) {
    const heights = Array.from({ length: ROOF + 1 }, (_, storey) => {
      const { move, order } = at({ storey });
      return move[1] * stagger(t, order);
    });
    for (let s = 1; s <= ROOF; s++) assert.ok(heights[s] >= heights[s - 1] - 1e-9, `storey ${s + 1} at ${t.toFixed(2)}`);
  }
});

test("stagger: early elements lead, all are home at 0 and all have arrived at 1", () => {
  assert.equal(stagger(0, 0), 0);
  assert.equal(stagger(0, 1), 0);
  assert.equal(stagger(1, 0), 1);
  assert.equal(stagger(1, 1), 1);
  assert.ok(stagger(0.4, 0) > stagger(0.4, 1));
});
