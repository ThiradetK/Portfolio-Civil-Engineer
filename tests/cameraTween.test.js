import { test } from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { easeInOutCubic } from "../src/scene/easing.js";
import { createTween } from "../src/scene/cameraTween.js";

const pose = (x, y, z, yaw = 0) => ({
  position: new Vector3(x, y, z),
  quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw),
});
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);
const samePose = (a, b) => {
  near(a.position.distanceTo(b.position), 0);
  near(Math.abs(a.quaternion.dot(b.quaternion)), 1);
};

test("easeInOutCubic hits endpoints, midpoint and clamps", () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(2), 1);
  assert.equal(easeInOutCubic(-1), 0);
});

test("tween starts at from, ends at to and reports done", () => {
  const from = pose(0, 0, 0), to = pose(10, 4, -2, Math.PI / 2);
  const tween = createTween(from, to, 1200, 1000);
  const start = tween.sample(1000);
  samePose(start.pose, from);
  assert.equal(start.done, false);
  const end = tween.sample(2200);
  samePose(end.pose, to);
  assert.equal(end.done, true);
});

test("tween midpoint position is halfway", () => {
  const tween = createTween(pose(0, 0, 0), pose(10, 4, -2), 1000, 0);
  const mid = tween.sample(500).pose.position;
  near(mid.x, 5);
  near(mid.y, 2);
  near(mid.z, -1);
});

test("retarget starts from current pose", () => {
  const a = createTween(pose(0, 0, 0), pose(10, 0, 0, 1), 1000, 0);
  const current = a.sample(400).pose;
  const b = createTween(current, pose(-5, 3, 2, -1), 1000, 400);
  samePose(b.sample(400).pose, current);
});

test("sampled pose is a copy, not the tween's endpoints", () => {
  const to = pose(1, 2, 3);
  const tween = createTween(pose(0, 0, 0), to, 100, 0);
  tween.sample(100).pose.position.set(99, 99, 99);
  assert.equal(to.position.x, 1);
});

test("zero duration returns target and done", () => {
  const b = pose(3, 2, 1);
  const result = createTween(pose(0, 0, 0), b, 0, 100).sample(100);
  samePose(result.pose, b);
  assert.equal(result.done, true);
});
