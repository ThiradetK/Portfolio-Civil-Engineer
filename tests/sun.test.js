import assert from "node:assert/strict";
import { test } from "node:test";
import { clock, lightAt } from "../src/scene/sun.js";

test("the sun rises in the east, stands high at noon and sets in the west", () => {
  assert.ok(lightAt(7).direction[0] > 0.5);
  assert.ok(lightAt(12).direction[1] > 0.9);
  assert.ok(lightAt(17).direction[0] < -0.5);
});

test("the light never drops below the ground, so shadows stay on the site", () => {
  for (let h = 0; h <= 24; h += 0.25) assert.ok(lightAt(h).direction[1] > 0.05, `hour ${h}`);
});

test("windows are lit before sunrise and after sunset, dark at midday", () => {
  assert.ok(lightAt(5.5).lamps > 0.8);
  assert.equal(lightAt(12).lamps, 0);
  assert.ok(lightAt(18.8).lamps > 0.8);
});

test("light changes without jumps", () => {
  for (let h = 4; h < 20; h += 0.05) {
    const a = lightAt(h), b = lightAt(h + 0.05);
    for (const key of ["sun", "sky", "lamps", "day"]) assert.ok(Math.abs(a[key] - b[key]) < 0.2, `${key} at ${h}`);
  }
});

test("clock text", () => {
  assert.equal(clock(5.5), "05:30");
  assert.equal(clock(17.999), "18:00");
});
