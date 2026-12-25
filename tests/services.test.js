// Pipes, ducts and trays: they must miss the structure and each other, and drains must fall.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildInterior, FIXTURES, WASH } from "../src/building/interior.js";
import { createKit } from "../src/building/kit.js";
import { ATRIUM, BOX, COLUMN, CULVERT, LEVELS, LIFT, ROOF, SLAB, STAIR, WALL, plateOf, roomOf } from "../src/building/plan.js";
import { SOIL_FALL, buildServices } from "../src/building/services.js";
import { buildStructure } from "../src/building/structure.js";

const kit = createKit(), members = [], runs = [];
buildStructure(kit, members);
buildInterior(kit);
buildServices(kit, runs);

const solids = members.flatMap((m) => {
  const name = kit.elements[m.id].name;
  if (m.type === "beam" || m.type === "cantilever") {
    const [[ax, az], [bx, bz]] = [m.from, m.to], h = m.b / 2, alongX = az === bz;
    return [{ name, x0: ax - (alongX ? 0 : h), x1: bx + (alongX ? 0 : h), z0: az - (alongX ? h : 0), z1: bz + (alongX ? h : 0), y0: m.y0, y1: m.y1 - SLAB }];
  }
  if (m.type.startsWith("column")) return [{ name, x0: m.x - COLUMN / 2, x1: m.x + COLUMN / 2, z0: m.z - COLUMN / 2, z1: m.z + COLUMN / 2, y0: m.y0, y1: m.y1 }];
  if (m.type === "cap" || m.type === "mat") return [{ name, ...m }];
  if (m.type === "wall") {
    const h = m.thick / 2;
    return [m.axis === "x" ? { name, x0: m.from, x1: m.to, z0: m.at - h, z1: m.at + h, y0: m.y0, y1: m.y1 } : { name, x0: m.at - h, x1: m.at + h, z0: m.from, z1: m.to, y0: m.y0, y1: m.y1 }];
  }
  return [];
});
const pointsOf = ({ a, b }) => {
  const n = Math.max(Math.ceil(Math.hypot(...b.map((v, i) => v - a[i])) / 0.04), 1);
  return Array.from({ length: n + 1 }, (_, i) => a.map((v, k) => v + ((b[k] - v) * i) / n));
};
const show = (p) => p.map((v) => v.toFixed(2)).join(", ");

test("no pipe, duct or tray passes through a beam, column, wall or foundation", () => {
  const hits = new Set();
  for (const run of runs) for (const p of pointsOf(run)) {
    const [x, y, z] = p, r = run.r, ry = run.flat ?? r;
    for (const s of solids) {
      if (x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1 && y + ry > s.y0 && y - ry < s.y1) hits.add(`${run.system} through ${s.name} near ${show(run.a)}`);
    }
  }
  assert.deepEqual([...hits], []);
});

test("the systems keep out of each other's way", () => {
  const cell = 0.5, grid = new Map(), hits = new Set();
  runs.forEach((run, id) => pointsOf(run).forEach((p) => {
    const key = p.map((v) => Math.floor(v / cell)).join();
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push({ id, p });
  }));
  for (const [key, list] of grid) {
    const [i, j, k] = key.split(",").map(Number);
    const near = [];
    for (const di of [0, 1]) for (const dj of [-1, 0, 1]) for (const dk of [-1, 0, 1]) near.push(...(grid.get([i + di, j + dj, k + dk].join()) ?? []));
    for (const one of list) for (const two of near) {
      const [a, b] = [runs[one.id], runs[two.id]];
      if (a.system === b.system) continue;
      const [dx, dy, dz] = one.p.map((v, n) => Math.abs(v - two.p[n]));
      if (dy < (a.flat ?? a.r) + (b.flat ?? b.r) && Math.hypot(dx, dz) < a.r + b.r) hits.add(`${a.system} and ${b.system} at ${show(one.p)}`);
    }
  }
  assert.deepEqual([...hits].slice(0, 12), []);
});

test("drains fall all the way, soil pipes at 1:10 or steeper", () => {
  for (const { system, a, b, r, gentle } of runs.filter((run) => run.fall)) {
    const flat = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (flat < 0.01) continue;
    const slope = (a[1] - b[1]) / flat;
    const least = gentle ? 1 / 100 : r > 0.05 ? SOIL_FALL : 1 / 100;
    assert.ok(slope >= least - 1e-6, `${system} from ${show(a)} falls ${slope.toFixed(3)}`);
  }
});

test("the drain reaches the culvert below its roof and above its floor", () => {
  const [last] = runs.filter((r) => r.system === "drain").slice(-1);
  assert.ok(last.b[1] - last.r > CULVERT.y + CULVERT.t && last.b[1] + last.r < CULVERT.y + CULVERT.h - CULVERT.t);
  assert.ok(last.b[2] > CULVERT.z - CULVERT.w / 2 && last.b[2] < CULVERT.z - CULVERT.w / 2 + CULVERT.t);
});

test("enough toilets for the floor area, as ministerial regulation no. 63 asks for offices", () => {
  const area = LEVELS.slice(0, ROOF).reduce((sum, _, s) => {
    const p = plateOf(s < BOX.from || s >= BOX.to ? 0 : s);
    return sum + (p.x1 - p.x0) * (p.z1 - p.z0);
  }, 0);
  const units = Math.ceil(area / 300);
  assert.ok(FIXTURES.women.toilets * ROOF >= 3 * units);
  assert.ok(FIXTURES.men.toilets * ROOF >= units && FIXTURES.men.urinals * ROOF >= 2 * units);
  assert.ok(FIXTURES.men.basins * ROOF >= units && FIXTURES.women.basins * ROOF >= units);
  assert.ok(WASH.stall.w >= 0.9 && WASH.stall.w * (WASH.stall.front - WASH.z0) >= 0.9);
});

test("every occupied square metre is within reach of a sprinkler", () => {
  const inside = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
  for (let s = 0; s < ROOF; s++) {
    const room = roomOf(s), heads = runs.heads.filter((h) => h.s === s);
    for (let x = room.x0 + 0.1; x < room.x1; x += 0.25) for (let z = room.z0 + 0.1; z < room.z1; z += 0.25) {
      const open = s > 0 && inside(ATRIUM, x, z);
      const washroom = inside({ x0: WASH.x0, x1: WASH.x1 + 0.1, z0: -9, z1: WASH.z1 + 0.1 }, x, z);
      if (open || washroom || inside({ ...STAIR, x1: STAIR.x1 + WALL }, x, z) || inside(LIFT, x, z)) continue;
      const near = Math.min(...heads.map((h) => Math.hypot(h.x - x, h.z - z)));
      if (s === 0 && inside(ATRIUM, x, z)) continue; // six storeys high: out of a ceiling sprinkler's reach
      assert.ok(near <= 3.25, // heads up to 4.6 m apart, 2.3 m from a wall (NFPA 13, light hazard)
        `storey ${s + 1} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${near.toFixed(2)} m`);
    }
  }
});

test("every toilet, urinal and basin drains, on every storey", () => {
  const soil = runs.filter((run) => run.system === "soil");
  const fittings = kit.elements.filter((e) => /^(Toilets?|Urinals|Basins?|Accessible toilet)$/.test(e.kind) && e.layer === "plumbing");
  assert.equal(fittings.length, ROOF * 5 + 1);
  const dry = [];
  for (const { kind, name, storey, min, max } of fittings) {
    const under = ([x, y, z]) => x > min[0] - 0.12 && x < max[0] + 0.12 && z > min[2] - 0.12 && z < max[2] + 0.12 && y < LEVELS[storey] + 0.4 && y > LEVELS[storey] - 0.4;
    const heads = soil.filter(({ a, b }) => under(a) || under(b)).length;
    const needed = { Toilets: FIXTURES.women.toilets, "Accessible toilet": 2 }[kind] ?? 1;
    if (heads < needed) dry.push(`${kind} ${name}: ${heads} of ${needed}`);
  }
  assert.deepEqual(dry, []);
});

test("every soil pipe leads on to another one, down to the treatment tank", () => {
  const soil = runs.filter((run) => run.system === "soil");
  const touches = (p, run) => pointsOf(run).some((q) => Math.hypot(...q.map((v, i) => v - p[i])) < run.r + 0.05);
  const tank = Math.min(...soil.flatMap(({ a, b }) => [a[1], b[1]]));
  const loose = soil.filter((run) => {
    const low = run.a[1] < run.b[1] ? run.a : run.b;
    return low[1] > tank + 0.01 && !soil.some((other) => other !== run && touches(low, other));
  });
  assert.deepEqual(loose.map(({ a, b }) => `${show(a)} to ${show(b)}`), []);
});
