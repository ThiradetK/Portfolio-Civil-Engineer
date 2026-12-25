import { Matrix4, Quaternion, Vector3 } from "three";

// Named camera views around the model, in units of its bounding radius. Angles in radians;
// azimuth 0 = +Z side, elevation 0 = level with the centre. Tuned by eye in the browser.
export const ORBIT_VIEWS = {
  Hero: { azimuth: 0.75, elevation: 0.38, distance: 2.15 },
  Structure: { azimuth: -0.6, elevation: 0.55, distance: 1.9 },
  "Frame detail": { azimuth: 2.6, elevation: 0.4, distance: 1.85 },
  Overview: { azimuth: 0.62, elevation: 0.4, distance: 2.9, aim: 0.12 }, // the Showcase stop in stops.js
  Plan: { azimuth: 0, elevation: 1.2, distance: 2.2 },
  // Start of the load-in fly-over: high and far, then the camera swoops to the first section.
  Intro: { azimuth: -0.5, elevation: 1.0, distance: 3.6 },
};

// Returns { position:[x,y,z], quaternion:[x,y,z,w] } — the same shape as SketchUp views in the glb.
// aim (model radii, optional) looks above the centre, which pushes the building down the screen.
export function orbitPose(center, radius, { azimuth, elevation, distance, aim = 0 }) {
  const r = radius * distance;
  const position = new Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  ).multiplyScalar(r).add(center);
  const look = new Matrix4().lookAt(position, center.clone().setY(center.y + aim * radius), new Vector3(0, 1, 0));
  const quaternion = new Quaternion().setFromRotationMatrix(look);
  return { position: position.toArray(), quaternion: quaternion.toArray() };
}

// Blend two orbit stops: the camera stays on the orbit around the
// building instead of cutting a straight chord through it. Azimuth goes the short way round.
export function blendOrbit(a, b, t) {
  const turn = Math.atan2(Math.sin(b.azimuth - a.azimuth), Math.cos(b.azimuth - a.azimuth));
  return {
    azimuth: a.azimuth + turn * t,
    elevation: a.elevation + (b.elevation - a.elevation) * t,
    distance: a.distance + (b.distance - a.distance) * t,
    aim: (a.aim ?? 0) + ((b.aim ?? 0) - (a.aim ?? 0)) * t,
  };
}

// Inverse of orbitPose: where a camera position sits on the orbit around `center`.
export function orbitParamsOf(position, center, radius) {
  const offset = new Vector3().subVectors(position, center);
  const r = offset.length();
  return {
    azimuth: Math.atan2(offset.x, offset.z),
    elevation: Math.asin(Math.min(Math.max(offset.y / r, -1), 1)),
    distance: r / radius,
  };
}
