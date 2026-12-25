import assert from "node:assert/strict";
import { test } from "node:test";
import { moveFor, stagger } from "../src/scene/explode.js";

const plan = { min: [0, -1.4, -26], max: [30, 7.9, 0] };
const column = { category: "frame", tag: "01 Column", min: [0, -1.4, -7.65], max: [0.8, 6.9, -6.95] };
const beam = { category: "frame", tag: "02 Beam", min: [0.5, 2.75, -0.7], max: [9.85, 3.4, 0] };
const tee = { category: "slab", tag: "07 TT slab", min: [10, 3, -7.15], max: [12.5, 3.4, -0.5] };
const east = { category: "envelope", tag: "04 VP", min: [30.2, -0.2, -20.8], max: [30.45, 7.7, -18.3] };
const west = { category: "envelope", tag: "04 VP", min: [-0.25, -0.2, -5], max: [0, 7.7, -2.5] };
const roof = { category: "roof", tag: "23 Steel structure & roof", min: [0, 6.6, -26], max: [30, 7.9, 0] };

test("columns stay on their foundations", () => {
  assert.deepEqual(moveFor(column, plan).move, [0, 0, 0]);
});

test("floors lift in building order: beams, then slabs, then roof", () => {
  const [b, s, r] = [beam, tee, roof].map((e) => moveFor(e, plan).move[1]);
  assert.ok(0 < b && b < s && s < r);
});

test("wall panels move straight out of the face they close", () => {
  assert.ok(moveFor(east, plan).move[0] > 1);
  assert.ok(moveFor(west, plan).move[0] < -1);
  assert.equal(moveFor(east, plan).move[2], 0);
});

test("order stays within 0..1 for every element", () => {
  for (const e of [column, beam, tee, east, west, roof]) {
    const { order } = moveFor(e, plan);
    assert.ok(order >= 0 && order <= 1);
  }
});

test("stagger: early elements lead, all are home at 0 and all have arrived at 1", () => {
  assert.equal(stagger(0, 0), 0);
  assert.equal(stagger(0, 1), 0);
  assert.equal(stagger(1, 0), 1);
  assert.equal(stagger(1, 1), 1);
  assert.ok(stagger(0.4, 0) > stagger(0.4, 1));
});
