import assert from "node:assert/strict";
import { test } from "node:test";
import { createSharpness } from "../src/scene/sharpness.js";

// A device: `cost` ms to draw one frame at pixel ratio 1, on a screen that refreshes every `beat` ms.
const run = (device, seconds, sharpness) => {
  for (let time = 0; time < seconds;) {
    const draw = device.cost * sharpness.ratio ** 2, took = Math.ceil(draw / device.beat - 1e-9) * device.beat / 1000;
    sharpness.frame(took, () => draw);
    time += took;
  }
  return sharpness;
};

test("a browser held to 30 frames a second keeps its full sharpness", () => {
  const sharpness = run({ cost: 2, beat: 100 / 3 }, 60, createSharpness(2));
  assert.equal(sharpness.ratio, 2);
  assert.equal(sharpness.weak, false);
});

test("a slow graphics card gives up pixels until it keeps up", () => {
  const sharpness = run({ cost: 9, beat: 100 / 6 }, 30, createSharpness(2));
  assert.ok(sharpness.ratio < 1.4 && sharpness.ratio >= 0.8, `${sharpness.ratio}`);
  assert.equal(sharpness.weak, false);
});

test("a card too slow even for the fewest pixels is called weak", () => {
  const sharpness = run({ cost: 60, beat: 100 / 6 }, 30, createSharpness(2));
  assert.equal(sharpness.ratio, 0.8);
  assert.equal(sharpness.weak, true);
});

test("sharpness comes back once the device is quick again", () => {
  const sharpness = run({ cost: 60, beat: 100 / 6 }, 30, createSharpness(2));
  run({ cost: 1.5, beat: 100 / 6 }, 120, sharpness);
  assert.equal(sharpness.ratio, 2);
  assert.equal(sharpness.weak, false);
});

test("it settles: a steady device does not swing between two sharpnesses", () => {
  for (const cost of [3, 5, 7, 9, 12, 20]) {
    const sharpness = run({ cost, beat: 100 / 6 }, 60, createSharpness(2)), settled = sharpness.ratio;
    let changes = 0;
    for (let i = 0; i < 10; i++) if (run({ cost, beat: 100 / 6 }, 12, sharpness).ratio !== settled) changes++;
    assert.equal(changes, 0, `cost ${cost}`);
  }
});
