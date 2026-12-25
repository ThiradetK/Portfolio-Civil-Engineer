import assert from "node:assert/strict";
import { test } from "node:test";
import { experience } from "../src/data/experience.js";
import { projects } from "../src/data/projects.js";
import { STOPS, blendStops, stopFor } from "../src/scene/stops.js";

test("every job and project has its own stop", () => {
  for (const { id } of [...experience.items, ...projects.items]) assert.ok(STOPS[id], id);
});

test("down the page the building only turns one way and the clock only runs forward", () => {
  const order = Object.values(STOPS);
  for (let i = 1; i < order.length; i++) {
    assert.ok(order[i].turn >= order[i - 1].turn, `turn at ${Object.keys(STOPS)[i]}`);
    assert.ok(order[i].time > order[i - 1].time, `time at ${Object.keys(STOPS)[i]}`);
  }
});

test("the building faces its own axes in the BIM section, so SketchUp views line up", () => {
  assert.equal(STOPS.showcase.turn % 1, 0);
});

test("blend meets both stops and mixes every channel in between", () => {
  const a = STOPS.top, b = STOPS.showcase;
  assert.deepEqual(blendStops(a, b, 0), a);
  assert.deepEqual(blendStops(a, b, 1), b);
  assert.equal(blendStops(a, b, 0.5).time, (a.time + b.time) / 2);
});

test("unknown ids fall back to the first stop", () => {
  assert.equal(stopFor("nope"), STOPS.top);
});
