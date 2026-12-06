import { test } from "node:test";
import assert from "node:assert/strict";
import { scrollBlend } from "../src/scene/scrollBlend.js";

// Three 1000px sections; viewport 800px tall, so its middle is at 400.
const rects = (offset) => ["a", "b", "c"].map((id, i) => ({ id, top: i * 1000 - offset, bottom: (i + 1) * 1000 - offset }));

test("holds the first section's view before its centre", () => {
  assert.deepEqual(scrollBlend(rects(0), 800), { from: "a", to: "a", t: 0 });
});

test("halfway between two centres blends a→b exactly half", () => {
  // offset 600: a centre at -100, b centre at 900, viewport middle 400.
  assert.deepEqual(scrollBlend(rects(600), 800), { from: "a", to: "b", t: 0.5 });
});

test("every bit of scroll turns the camera: 10% of the way gives t = 0.1", () => {
  const { from, to, t } = scrollBlend(rects(200), 800); // a centre 300, middle 400: 10% toward b
  assert.equal(from, "a");
  assert.equal(to, "b");
  assert.ok(Math.abs(t - 0.1) < 1e-9, `t=${t}`);
});

test("holds the last section's view after its centre", () => {
  assert.deepEqual(scrollBlend(rects(2500), 800), { from: "c", to: "c", t: 0 });
});

test("empty input returns null", () => {
  assert.equal(scrollBlend([], 800), null);
});

test("a short last section still reaches its view at the bottom of the page", () => {
  // Last section c is 300px tall and the page ends with it: at max scroll its centre (650)
  // sits below the viewport middle (400), so without clamping t would stop short of 1.
  const short = [
    { id: "a", top: -1200, bottom: -200 },
    { id: "b", top: -200, bottom: 500 },
    { id: "c", top: 500, bottom: 800 },
  ];
  assert.deepEqual(scrollBlend(short, 800, 800), { from: "c", to: "c", t: 0 });
});
