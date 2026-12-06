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

test("blendOrbit interpolates elevation and distance linearly", async () => {
  const { blendOrbit } = await import("../src/scene/orbitViews.js");
  const p = blendOrbit({ azimuth: 0, elevation: 0.2, distance: 2 }, { azimuth: 1, elevation: 0.6, distance: 3 }, 0.5);
  near(p.azimuth, 0.5);
  near(p.elevation, 0.4);
  near(p.distance, 2.5);
});

test("blendOrbit takes the short way round in azimuth", async () => {
  const { blendOrbit } = await import("../src/scene/orbitViews.js");
  // 3.0 → -3.0 is 0.283 rad the short way (through π), not 6 rad the long way.
  const p = blendOrbit({ azimuth: 3, elevation: 0, distance: 1 }, { azimuth: -3, elevation: 0, distance: 1 }, 0.5);
  near(Math.abs(Math.cos(p.azimuth) - Math.cos(Math.PI)), 0, 1e-3);
});

test("orbitParamsOf inverts orbitPose", async () => {
  const { orbitParamsOf } = await import("../src/scene/orbitViews.js");
  const center = new Vector3(3, 1, -2);
  const params = { azimuth: -2.1, elevation: 0.6, distance: 1.8 };
  const back = orbitParamsOf(new Vector3().fromArray(orbitPose(center, 5, params).position), center, 5);
  near(back.azimuth, params.azimuth);
  near(back.elevation, params.elevation);
  near(back.distance, params.distance);
});
