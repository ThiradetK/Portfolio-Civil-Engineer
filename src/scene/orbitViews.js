import { Matrix4, Quaternion, Vector3 } from "three";

// Camera stops around the model, in units of its bounding radius. Angles in radians;
// azimuth 0 = +Z side, elevation 0 = level with the centre. Tuned by eye in the browser.
export const ORBIT_VIEWS = {
  Hero: { azimuth: 0.75, elevation: 0.42, distance: 2.35 },
  Approach: { azimuth: 1.9, elevation: 0.3, distance: 2.0 },
  Structure: { azimuth: -0.6, elevation: 0.55, distance: 1.9 },
  "Frame detail": { azimuth: 2.6, elevation: 0.38, distance: 1.5 },
  Overview: { azimuth: 0.4, elevation: 0.7, distance: 2.3 },
  Plan: { azimuth: 0, elevation: 1.2, distance: 2.2 },
  Wide: { azimuth: -1.2, elevation: 0.28, distance: 2.4 },
  // Start of the load-in fly-over: high and far, then the camera swoops to the first section.
  Intro: { azimuth: -0.5, elevation: 1.0, distance: 3.6 },
};

// Returns { position:[x,y,z], quaternion:[x,y,z,w] } — the same shape as SketchUp views in the glb.
export function orbitPose(center, radius, { azimuth, elevation, distance }) {
  const r = radius * distance;
  const position = new Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  ).multiplyScalar(r).add(center);
  const look = new Matrix4().lookAt(position, center, new Vector3(0, 1, 0));
  const quaternion = new Quaternion().setFromRotationMatrix(look);
  return { position: position.toArray(), quaternion: quaternion.toArray() };
}
