import { Quaternion, Vector3 } from "three";
import { easeInOutCubic } from "./easing.js";

// Pose = { position: Vector3, quaternion: Quaternion }. Endpoints are copied so callers can't mutate them mid-tween.
export function createTween(from, to, durationMs, startMs) {
  const a = { position: from.position.clone(), quaternion: from.quaternion.clone() };
  const b = { position: to.position.clone(), quaternion: to.quaternion.clone() };
  return {
    sample(nowMs) {
      const progress = durationMs <= 0 ? 1 : (nowMs - startMs) / durationMs;
      const k = easeInOutCubic(progress);
      return {
        pose: {
          position: new Vector3().lerpVectors(a.position, b.position, k),
          quaternion: new Quaternion().slerpQuaternions(a.quaternion, b.quaternion, k),
        },
        done: progress >= 1,
      };
    },
  };
}
