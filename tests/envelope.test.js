// The glass front closes every storey from wall to wall; only the open doors let anything through.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildEnvelope } from "../src/building/envelope.js";
import { createKit } from "../src/building/kit.js";
import { BEAM, LEVELS, ROOF, plateOf } from "../src/building/plan.js";

const kit = createKit();
buildEnvelope(kit);
const meshes = kit.meshes();

// Where the front (z) is open at height y: stretches of x wider than a joint.
function gapsAt(y, z, from, to) {
  const covered = [];
  for (const { layer, position: P, index } of meshes) {
    if (layer !== "facade" && layer !== "envelope") continue;
    for (let i = 0; i < index.length; i += 3) {
      const v = [0, 1, 2].map((k) => P.slice(index[i + k] * 3, index[i + k] * 3 + 3));
      if (v.some((p) => Math.abs(p[2] - z) > 0.2)) continue;
      const cut = [0, 1, 2].flatMap((k) => {
        const [a, b] = [v[k], v[(k + 1) % 3]];
        return (a[1] - y) * (b[1] - y) < 0 ? [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])] : [];
      });
      if (cut.length === 2) covered.push([Math.min(...cut), Math.max(...cut)]);
    }
  }
  const gaps = [];
  let end = from;
  for (const [a, b] of covered.sort((p, q) => p[0] - q[0])) {
    if (a - end > 0.03 && end < to) gaps.push([end, Math.min(a, to)]);
    end = Math.max(end, b);
  }
  if (to - end > 0.03) gaps.push([end, to]);
  return gaps.map((gap) => gap.map((x) => +x.toFixed(2)));
}

for (let s = 0; s < ROOF; s++) {
  test(`the front of storey ${s + 1} is closed`, () => {
    const p = plateOf(s >= 3 && s < 5 ? 3 : 0), front = p.z1 - 0.1, [from, to] = [p.x0 + 0.2, p.x1 - 0.2];
    assert.deepEqual(gapsAt(LEVELS[s + 1] - BEAM.h - 0.3, front, from, to), [], "above the doors");
    const doors = { 0: [-0.76, 0.81], 5: [5.1, 6.38] }[s]; // the way through, between the open leaves
    for (const [a, b] of gapsAt(LEVELS[s] + 1.2, front, from, to)) {
      assert.ok(doors && a >= doors[0] && b <= doors[1], `open from ${a} to ${b}`);
    }
  });
}
