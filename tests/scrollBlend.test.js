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

test("plateau: just past a centre the camera has not started moving", () => {
  const { from, t } = scrollBlend(rects(200), 800); // a centre 300, middle 400: 10% toward b
  assert.equal(from, "a");
  assert.equal(t, 0);
});

test("holds the last section's view after its centre", () => {
  assert.deepEqual(scrollBlend(rects(2500), 800), { from: "c", to: "c", t: 0 });
});

test("empty input returns null", () => {
  assert.equal(scrollBlend([], 800), null);
});
