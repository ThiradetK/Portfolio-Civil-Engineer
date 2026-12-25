// The people on the site and the lift: they keep clear of the building, of the visitor's eye on the walk
// inside, and go along when the storeys pull apart.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { buildBuilding } from "../src/building/index.js";
import { LEVELS } from "../src/building/plan.js";
import { TOUR, createTour } from "../src/building/tour.js";
import { moveFor } from "../src/scene/explode.js";
import { STANDING, WALKS, createLife } from "../src/scene/life.js";
import { nearest, sub } from "./nearest.js";

const BODY = { radius: 0.2, low: 0.45, height: 1.85 }; // metres; feet are left out, they stand on something
const EYE_CLEAR = 0.5; // the camera never passes closer than this to anybody

// Everywhere somebody can be: { x, z, floor }.
const spots = [
  ...STANDING.map(([x, floor, z]) => ({ x, z, floor })),
  ...WALKS.flatMap(({ path, floor = null }) => path.slice(1).flatMap((b, i) => {
    const a = path[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1);
    return Array.from({ length: n + 1 }, (_, k) => ({ x: a[0] + ((b[0] - a[0]) * k) / n, z: a[1] + ((b[1] - a[1]) * k) / n, floor }));
  })),
];
const feet = ({ floor }) => (floor === null ? 0 : LEVELS[floor]);

const site = () => {
  const meshes = [];
  const uniforms = { uWet: { value: 0 }, uExplode: { value: 0 } };
  const life = createLife({
    uniforms,
    meshOf(part, { count, walker = false, layer = "life", move }) {
      const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), count);
      meshes.push({ mesh, walker, layer, move });
      return mesh;
    },
  });
  return { life, uniforms, meshes };
};
const at = (mesh, i) => {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixPosition(m);
};

test("nobody stands in or walks through anything", () => {
  const { meshes, elements } = buildBuilding();
  const cells = new Map();
  for (const spot of spots) {
    const key = [Math.floor(spot.x), Math.floor(spot.z)].join();
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(spot);
  }
  const reach = BODY.radius, hits = new Map();
  for (const { material, position: P, index, element } of meshes) {
    if (material === "leaf") continue;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => P.slice(index[i + k] * 3, index[i + k] * 3 + 3));
      const low = a.map((v, k) => Math.min(v, b[k], c[k]) - reach), high = a.map((v, k) => Math.max(v, b[k], c[k]) + reach);
      if (high[1] < 0) continue;
      for (let cx = Math.floor(low[0]); cx <= Math.floor(high[0]); cx++) for (let cz = Math.floor(low[2]); cz <= Math.floor(high[2]); cz++) {
        for (const spot of cells.get([cx, cz].join()) ?? []) {
          const { x, z } = spot, y = feet(spot);
          if (x < low[0] || x > high[0] || z < low[2] || z > high[2] || y + BODY.low > high[1] || y + BODY.height < low[1]) continue;
          for (let h = BODY.low; h < BODY.height; h += 0.15) {
            const p = [x, y + h, z];
            if (Math.hypot(...sub(p, nearest(p, a, b, c))) >= reach) continue;
            const e = elements[element[index[i] * 2]];
            hits.set(`${e.kind} ${e.name}, floor ${spot.floor}`, [x, z].map((v) => v.toFixed(2)).join(", "));
            break;
          }
        }
      }
    }
  }
  assert.deepEqual([...hits], []);
});

test("nobody jumps: every step between two frames is a step", () => {
  const { life, meshes } = site(), walkers = meshes.filter(({ walker }) => walker);
  let before = null;
  for (let time = 0; time < 240; time += 0.1) {
    life.update(time, 0.1);
    const here = walkers.flatMap(({ mesh }) => Array.from({ length: mesh.count }, (_, i) => at(mesh, i)));
    before?.forEach((p, i) => assert.ok(p.distanceTo(here[i]) < 0.25, `${p.distanceTo(here[i]).toFixed(1)} m at ${time.toFixed(1)} s`));
    before = here;
  }
});

test("the walk inside never passes through anybody", () => {
  const tour = createTour(TOUR), close = new Set();
  for (let t = 0; t <= 1; t += 1 / 1500) {
    const { eye: [x, y, z], room } = tour.at(t);
    for (const spot of spots) {
      const over = Math.max(y - feet(spot) - BODY.height, 0);
      if (y < feet(spot) || Math.hypot(x - spot.x, z - spot.z, over) >= EYE_CLEAR) continue;
      close.add(`${room}: ${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}`);
    }
  }
  assert.deepEqual([...close], []);
});

test("people and the lift rise with their storey when the building pulls apart", () => {
  const { life, meshes } = site();
  const wanted = (storey) => { // what the shader does with every element of that storey
    const { move, order } = moveFor({ layer: "interior", storey, out: [0, 0] });
    return [...move, order];
  };
  const moveAt = (move, i) => [0, 1, 2, 3].map((k) => move.array[i * 4 + k]);
  const same = (got, want, what) => got.forEach((v, k) => assert.ok(Math.abs(v - want[k]) < 1e-3, `${what}: ${got} instead of ${want}`));
  life.update(0, 0);
  for (const { mesh, move } of meshes.filter(({ walker }) => walker)) {
    for (let i = 0; i < mesh.count; i++) same(moveAt(move, i), wanted(Math.max(LEVELS.indexOf(LEVELS.findLast((y) => y <= at(mesh, i).y + 0.01)), 0)), "a person");
  }
  const cabin = meshes.find(({ layer }) => layer === "services"), seen = new Set();
  for (let time = 0; time < 120; time += 0.5) {
    life.update(time, 0.5);
    const storey = LEVELS.findIndex((y) => Math.abs(y - at(cabin.mesh, 0).y) < 1e-6);
    if (storey < 0) continue;
    seen.add(storey);
    same(moveAt(cabin.move, 0), wanted(storey), `the lift at storey ${storey + 1}`);
  }
  assert.equal(seen.size, 6);
});
