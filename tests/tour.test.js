import assert from "node:assert/strict";
import { test } from "node:test";
import { buildBuilding } from "../src/building/index.js";
import { LEVELS } from "../src/building/plan.js";
import { TOUR, createTour } from "../src/building/tour.js";
import { nearest, sub } from "./nearest.js";

const { meshes, elements } = buildBuilding();
const tour = createTour(TOUR);
const CLEAR = 0.16; // metres kept from every surface, so nothing is ever cut by the camera

test("the walk never comes close enough to a surface to cut through it", () => {
  const eyes = Array.from({ length: 1200 }, (_, i) => ({ t: i / 1199, ...tour.at(i / 1199) }));
  const stretches = Array.from({ length: 60 }, (_, i) => eyes.slice(i * 20, i * 20 + 20)).map((list) => ({
    list, min: [0, 1, 2].map((k) => Math.min(...list.map(({ eye }) => eye[k]))), max: [0, 1, 2].map((k) => Math.max(...list.map(({ eye }) => eye[k]))),
  }));
  const hits = new Map();
  for (const { layer, material, position: P, index, element } of meshes) {
    if (material === "leaf") continue; // brushing past a tree is fine
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => P.slice(index[i + k] * 3, index[i + k] * 3 + 3));
      const low = a.map((v, k) => Math.min(v, b[k], c[k]) - CLEAR), high = a.map((v, k) => Math.max(v, b[k], c[k]) + CLEAR);
      const close = stretches.filter(({ min, max }) => min.every((v, k) => v <= high[k] && max[k] >= low[k]));
      for (const { t, eye } of close.flatMap(({ list }) => list)) {
        if (eye.some((v, k) => v < low[k] || v > high[k])) continue;
        const gap = Math.hypot(...sub(eye, nearest(eye, a, b, c)));
        const e = elements[element[index[i] * 2]];
        const key = `${layer} ${e.kind} ${e.name}`;
        if (gap < CLEAR && gap < (hits.get(key)?.gap ?? 9)) hits.set(key, { gap: +gap.toFixed(2), t: +t.toFixed(3), eye: eye.map((v) => +v.toFixed(2)) });
      }
    }
  }
  assert.deepEqual([...hits], []);
});

test("the eye moves at a walking or lifting pace indoors, never in a jump", () => {
  const dt = 1 / 1800;
  for (let t = 0; t + dt < 1; t += dt) {
    const a = tour.at(t).eye, b = tour.at(t + dt).eye;
    const speed = Math.hypot(...sub(b, a)) / (dt * tour.seconds);
    const inside = Math.abs(a[0]) < 8 && Math.abs(a[2]) < 6 && a[1] < LEVELS[6];
    if (inside) assert.ok(speed < 2.6, `${speed.toFixed(1)} m/s at ${t.toFixed(3)}`);
  }
});

test("every room on the list is reached, in order", () => {
  assert.ok(tour.rooms.length >= 10);
  for (let i = 1; i < tour.rooms.length; i++) assert.ok(tour.rooms[i].from > tour.rooms[i - 1].from);
  assert.equal(tour.at(1).room, tour.rooms.at(-1).room);
});
