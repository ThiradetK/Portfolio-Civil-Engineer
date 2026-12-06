import { test } from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { orbitPose, ORBIT_VIEWS } from "../src/scene/orbitViews.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);

test("orbitPose places the camera at distance*radius from the centre", () => {
  const center = new Vector3(1, 2, 3);
  const pose = orbitPose(center, 10, { azimuth: 0.7, elevation: 0.4, distance: 2.5 });
  near(new Vector3().fromArray(pose.position).distanceTo(center), 25);
});

test("azimuth 0, elevation 0 puts the camera on +Z looking at the centre", () => {
  const pose = orbitPose(new Vector3(0, 0, 0), 4, { azimuth: 0, elevation: 0, distance: 1 });
  assert.deepEqual(pose.position.map((v) => Math.round(v * 1e6) / 1e6), [0, 0, 4]);
  const forward = new Vector3(0, 0, -1).applyQuaternion(new Quaternion().fromArray(pose.quaternion));
  near(forward.z, -1);
});

test("positive elevation raises the camera and looks down", () => {
  const pose = orbitPose(new Vector3(0, 0, 0), 10, { azimuth: 1, elevation: 0.5, distance: 1 });
  assert.ok(pose.position[1] > 0);
  const forward = new Vector3(0, 0, -1).applyQuaternion(new Quaternion().fromArray(pose.quaternion));
  assert.ok(forward.y < 0);
});

test("every section's view name exists in ORBIT_VIEWS or is a SketchUp scene", async () => {
  const { SECTION_VIEWS } = await import("../src/scene/sectionViews.js");
  for (const { view } of Object.values(SECTION_VIEWS)) assert.ok(view in ORBIT_VIEWS, `${view} has no orbit definition`);
});
