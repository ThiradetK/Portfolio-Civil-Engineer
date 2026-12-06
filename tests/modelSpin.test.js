import { test } from "node:test";
import assert from "node:assert/strict";
import { spinFor, parkedSpin, liftFor } from "../src/scene/modelSpin.js";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test("spin is one full turn over the whole page", () => {
  close(spinFor(0), 0);
  close(spinFor(0.5), Math.PI);
  close(spinFor(1), 2 * Math.PI);
});

test("spin clamps progress outside 0..1 (overscroll)", () => {
  close(spinFor(-0.2), 0);
  close(spinFor(1.3), 2 * Math.PI);
});

test("parking snaps to the nearest whole turn so SketchUp views line up", () => {
  close(parkedSpin(0.7 * 2 * Math.PI), 2 * Math.PI);
  close(parkedSpin(0.3 * 2 * Math.PI), 0);
});

test("lift is zero at rest and grows with the turn still to go, capped", () => {
  close(liftFor(0), 0);
  assert.ok(liftFor(0.1) > 0);
  close(liftFor(-0.1), liftFor(0.1));
  close(liftFor(10), liftFor(100));
  assert.ok(liftFor(10) <= 1);
});
