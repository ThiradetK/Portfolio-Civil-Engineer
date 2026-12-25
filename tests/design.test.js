// The building on the page belongs to an engineer, so its sizes have to make sense. This file checks the
// model itself (not a copy of its numbers) against Thai building regulations and a preliminary strength
// design for gravity load, plus wind on the core. It is not a full design: earthquake, torsion,
// deflection over time and connections are not covered, and the pile capacity is an assumption.
//
//   MR 7    ministerial regulation B.E. 2566 on structural design: loads, load factors, strength factors
//   MR 33   ministerial regulation no. 33 (2535): what counts as a high-rise
//   MR 55   ministerial regulation no. 55 (2543): stairs, heights, setbacks
//   ACI     ACI 318 strength equations, metric form
import assert from "node:assert/strict";
import { test } from "node:test";
import { createKit } from "../src/building/kit.js";
import * as P from "../src/building/plan.js";
import { STEEL, barsOf, takeOff } from "../src/building/rebar.js";
import { buildStructure } from "../src/building/structure.js";

const kit = createKit(), members = [];
buildStructure(kit, members);
const { elements } = kit;
const of = (type) => members.filter((m) => m.type === type);

// ---- Materials and loads (kN, m, MPa) ----
const FC = 28, FY = 390; // concrete cylinder strength, SD40 deformed bar
const CONCRETE = 24, FINISHES = 2; // kN/m³; kPa of topping, ceiling, services and partitions
const LIVE = { floor: 3, roof: 3, terrace: 5 }; // kPa; MR 7 cl. 11 asks 2.5 offices, 3.0 halls, 2.0 roof deck
const DEAD_FACTOR = 1.4, LIVE_FACTOR = 1.7; // MR 7 cl. 7
const PHI = { bend: 0.9, shear: 0.85, tied: 0.7 }; // MR 7 cl. 8
const area = (d) => (Math.PI * d * d) / 4; // mm²
const factored = (dead, live) => DEAD_FACTOR * dead + LIVE_FACTOR * live;
// Design moment strength (kNm) of a section b x h with one layer of steel. ACI 22.2
const bendStrength = (steel, b, d) => (PHI.bend * steel * FY * (d - (steel * FY) / (2 * 0.85 * FC * b))) / 1e6;
const depth = (h, m, d) => h * 1000 - m.cover * 1000 - (m.tie ?? 0) - d / 2;
const slabDead = P.SLAB * CONCRETE + FINISHES;

// ---- Rules on the building's shape ----
test("the roof deck stays under 23 m, so high-rise rules do not apply (MR 33 cl. 1)", () => {
  assert.ok(P.LEVELS[P.ROOF] < 23);
});

test("offices have at least 3.0 m from floor to floor, meeting rooms 3.5 m (MR 55 cl. 22)", () => {
  for (let s = 0; s < P.ROOF; s++) assert.ok(P.LEVELS[s + 1] - P.LEVELS[s] >= 3.5 - 1e-9, `storey ${s + 1}`);
});

test("the main stair is wide, gentle and has full landings (MR 55 cl. 24)", () => {
  const { tread, landing, gap } = P.STAIR;
  const width = (P.STAIR.x1 - P.STAIR.x0 - P.WALL - gap) / 2;
  assert.ok(width >= 1.5 - 1e-9, `clear width ${width}`);
  assert.ok(tread >= 0.25);
  assert.ok(landing >= width - 1e-9);
  for (let s = 0; s < P.ROOF; s++) {
    const half = (P.LEVELS[s + 1] - P.LEVELS[s]) / 2, n = P.risersIn(s);
    assert.ok(half / n <= 0.18, `riser ${half / n}`);
    assert.ok(half <= 4, "a landing at least every 4 m of height");
    const inner = P.STAIR.z1 - P.STAIR.z0 - 2 * P.WALL;
    const far = inner - landing - (n - 1) * tread;
    assert.ok(far >= width - 1e-9, `half landing ${far} on storey ${s + 1}`);
  }
  assert.ok(P.STAIR_DOOR.z1 <= P.STAIR.z1 - P.WALL && P.STAIR_DOOR.z0 >= P.STAIR.z1 - P.WALL - landing, "the door opens on to the landing");
});

test("a second way out: an open steel stair with a proper fire door (MR 55 cl. 27-32)", () => {
  assert.ok(P.ROOF >= 4, "four storeys or more need one");
  assert.ok(P.ESCAPE.width >= 0.6);
  assert.ok(P.ESCAPE_DOOR.x1 - P.ESCAPE_DOOR.x0 >= 0.8 && P.ESCAPE_DOOR.h >= 1.9);
  assert.ok(P.ESCAPE.landing >= P.ESCAPE.width);
  for (let s = 0; s < P.ROOF; s++) {
    const riser = (P.LEVELS[s + 1] - P.LEVELS[s]) / 2 / P.risersIn(s);
    assert.ok(Math.atan(riser / P.ESCAPE.tread) < Math.PI / 3, "gentler than 60 degrees");
  }
  assert.ok(Math.abs(P.ESCAPE_DOOR.x0 - P.GRID_X[2]) > P.COLUMN / 2, "no column in the doorway");
});

test("setbacks and height against the street (MR 55 cl. 41, 44)", () => {
  const street = P.STREET.z1 - P.STREET.z0;
  assert.ok(street >= 10 && street <= 20);
  const front = P.plateOf(P.BOX.from).z1 + 0.42; // fins included
  assert.ok(P.STREET.z0 - front >= street / 10, "a tenth of the street's width behind its edge");
  // Nothing taller than twice its distance to the far side of the street.
  const tall = [[front, P.LEVELS[P.BOX.to] + P.GUARD], [6, P.LEVELS[P.ROOF] + P.GUARD], [P.STAIR.z1, P.TOWER_TOP + 0.2]];
  for (const [z, height] of tall) assert.ok(height <= 2 * (P.STREET.z1 - z), `${height} m at z ${z}`);
});

// ---- Loads down the building ----
// Every 0.1 m square of floor goes to the nearest support on the grid; the slab's beams come with it.
const beamsOn = (level) => members.filter((m) => m.level === level && (m.type === "beam" || m.type === "cantilever"))
  .reduce((sum, m) => sum + elements[m.id].volume, 0);
const inside = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const nearest = (list, v) => list.reduce((best, w, i) => (Math.abs(w - v) < Math.abs(list[best] - v) ? i : best), 0);
const FACADE = { panel: 0.18 * CONCRETE * 0.8, glass: 1 }; // kPa of wall
const support = (x, z) => `${"ABCD"[nearest(P.GRID_X, x)]}${nearest(P.GRID_Z, z) + 1}`;
// MR 7 cl. 13: how much of the live load may be left out, counting floors down from the roof.
const LEFT_OUT = [0, 0, 0, 0.1, 0.2, 0.3, 0.4];

const loads = {}; // mark -> { dead, live } at the foot of the column, and per level
for (let level = P.ROOF; level > 0; level--) {
  const slab = of("slab").find((m) => m.level === level), plate = P.plateOf(level);
  const floorArea = slab.rects.reduce((sum, r) => sum + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
  const dead = slabDead + (beamsOn(level) * CONCRETE) / floorArea;
  const add = (mark, d, l) => {
    const load = (loads[mark] ??= { dead: 0, live: 0, at: {} });
    load.dead += d;
    load.live += l;
    load.at[level] = { dead: load.dead, live: load.live };
  };
  const main = P.plateOf(0);
  for (let x = plate.x0 + 0.05; x < plate.x1; x += 0.1) for (let z = plate.z0 + 0.05; z < plate.z1; z += 0.1) {
    if (!slab.rects.some((r) => inside(r, x, z))) continue;
    const live = level === P.ROOF ? LIVE.roof : level === P.BOX.to && !inside(main, x, z) ? LIVE.terrace : LIVE.floor;
    add(support(x, z), dead * 0.01, live * (1 - LEFT_OUT[P.ROOF - level]) * 0.01);
  }
  // Walls stand on the floor below them and hang on its edge.
  const storey = level < P.ROOF ? P.LEVELS[level + 1] - P.LEVELS[level] : P.GUARD, wall = P.plateOf(Math.min(level, P.ROOF));
  const box = level >= P.BOX.from && level < P.BOX.to;
  for (let x = wall.x0 + 0.05; x < wall.x1; x += 0.1) {
    add(support(x, wall.z1), FACADE.glass * storey * 0.1, 0);
    add(support(x, wall.z0), FACADE.panel * storey * 0.1, 0);
  }
  for (let z = wall.z0 + 0.05; z < wall.z1; z += 0.1) {
    add(support(wall.x0, z), FACADE.panel * storey * 0.1, 0);
    add(support(wall.x1, z), (box ? FACADE.glass : FACADE.panel) * storey * 0.1, 0);
  }
  for (const { mark } of P.COLUMNS) add(mark, P.COLUMN ** 2 * CONCRETE * (P.LEVELS[level] - P.LEVELS[level - 1]), 0);
}

test("columns carry their share of every floor with ties close enough (ACI 22.4.2, 25.7.2)", () => {
  for (const { mark } of P.COLUMNS) {
    for (let level = 1; level <= P.ROOF; level++) {
      const steel = level - 1 < 3 ? STEEL.columnLow : STEEL.columnHigh;
      const [count, d] = steel.main, As = count * area(d), Ag = (P.COLUMN * 1000) ** 2;
      const strength = (0.8 * PHI.tied * (0.85 * FC * (Ag - As) + FY * As)) / 1000;
      const { dead, live } = loads[mark].at[level];
      const need = factored(dead, live);
      assert.ok(need <= 0.85 * strength, `${mark} storey ${level}: ${need.toFixed(0)} kN of ${strength.toFixed(0)}`); // the rest is for bending
      assert.ok(As / Ag >= 0.01 && As / Ag <= 0.04, "1 to 4 % steel, so laps still fit");
      assert.ok(steel.open <= Math.min((16 * d) / 1000, (48 * steel.tie) / 1000, P.COLUMN));
    }
  }
});

test("floor beams carry the slab in bending and shear (ACI 9.5, 22.5)", () => {
  const { bottom, top, tie, close } = STEEL.beam, b = P.BEAM.b * 1000, d = depth(P.BEAM.h, STEEL.beam, top[1]);
  const steel = Math.min(bottom[0], top[0]) * area(top[1]);
  const strength = bendStrength(steel, b, d);
  const shear = (PHI.shear * (0.17 * Math.sqrt(FC) * b * d + (2 * area(tie) * FY * d) / (close * 1000))) / 1000;
  assert.ok(steel >= (1.4 / FY) * b * d, "minimum steel");
  const clear = (b - 2 * STEEL.beam.cover * 1000 - 2 * tie - top[0] * top[1]) / (top[0] - 1);
  assert.ok(clear >= 25, `bars ${clear.toFixed(0)} mm apart`);
  // Widest bay: slab from both sides (45 degree lines), a concrete wall panel on top for good measure.
  const span = P.GRID_Z[1] - P.GRID_Z[0] - P.COLUMN, bay = P.GRID_X[1] - P.GRID_X[0];
  const self = P.BEAM.b * (P.BEAM.h - P.SLAB) * CONCRETE;
  const load = factored(slabDead, LIVE.floor) * (bay / 3) * ((3 - (bay / 5.6) ** 2) / 2) * 2 + DEAD_FACTOR * self;
  const edge = factored(slabDead, LIVE.floor) * (bay / 3) * 1.05 + DEAD_FACTOR * (self + FACADE.panel * 3.5);
  const worst = Math.max(load, edge);
  assert.ok((worst * span ** 2) / 10 <= strength, `${((worst * span ** 2) / 10).toFixed(0)} kNm of ${strength.toFixed(0)}`);
  assert.ok((1.15 * worst * span) / 2 <= shear, `${((1.15 * worst * span) / 2).toFixed(0)} kN of ${shear.toFixed(0)}`);
  assert.ok(P.BEAM.h >= span / 16, "deep enough not to sag");
});

test("the box's cantilever beams hold it up even without the raking columns", () => {
  const { top, bottom, tie, close } = STEEL.cantilever, b = P.CANTILEVER.b * 1000;
  const d = depth(P.CANTILEVER.h, STEEL.cantilever, top[1]);
  const strength = bendStrength(top[0] * area(top[1]), b, d);
  const shear = (PHI.shear * (0.17 * Math.sqrt(FC) * b * d + (2 * area(tie) * FY * d) / (close * 1000))) / 1000;
  const reach = P.plateOf(P.BOX.from).z1 - P.GRID_Z[2] - P.COLUMN / 2;
  const bay = (P.GRID_X[2] - P.GRID_X[0]) / 2;
  const edgeBeam = P.BEAM.b * (P.BEAM.h - P.SLAB) * CONCRETE;
  for (const [live, wall] of [[LIVE.floor, FACADE.glass * 3.5 + 0.5], [LIVE.terrace, FACADE.glass * P.GUARD]]) {
    const spread = factored(slabDead, live) * bay + DEAD_FACTOR * P.CANTILEVER.b * (P.CANTILEVER.h - P.SLAB) * CONCRETE;
    const tip = DEAD_FACTOR * (edgeBeam + wall) * bay;
    const moment = (spread * reach ** 2) / 2 + tip * reach;
    assert.ok(moment <= strength, `${moment.toFixed(0)} kNm of ${strength.toFixed(0)}`);
    assert.ok(spread * reach + tip <= shear);
  }
  const clear = (b - 2 * STEEL.cantilever.cover * 1000 - 2 * tie - top[0] * top[1]) / (top[0] - 1);
  assert.ok(clear >= 25 && bottom[0] >= 2);
  assert.ok(P.CANTILEVER.h >= reach / 8);
  for (const m of of("cantilever")) assert.ok(m.back >= reach / 2 + 0.5, "top bars run well back into the next span");
});

test("the slab spans both ways between its beams (ACI 8, strips sharing load by stiffness)", () => {
  const { top, cover } = STEEL.slab, d = P.SLAB * 1000 - cover * 1000 - 1.5 * top[0]; // inner layer
  const steel = area(top[0]) / top[1];
  const strength = bendStrength(steel, 1000, d);
  const short = P.GRID_X[1] - P.GRID_X[0] - P.BEAM.b, long = P.GRID_Z[1] - P.GRID_Z[0] - P.BEAM.b;
  const share = long ** 4 / (long ** 4 + short ** 4);
  const moment = (factored(slabDead, Math.max(LIVE.floor, LIVE.roof)) * share * short ** 2) / 10;
  assert.ok(moment <= strength, `${moment.toFixed(1)} kNm/m of ${strength.toFixed(1)}`);
  const overhang = P.plateOf(P.BOX.from).z1 - P.GRID_Z[2]; // one way, row 3 to the edge beam
  assert.ok((factored(slabDead, LIVE.terrace) * overhang ** 2) / 10 <= strength);
  assert.ok(steel >= 0.0018 * P.SLAB * 1e6 && top[1] <= Math.min(2 * P.SLAB, 0.45));
  assert.ok(P.SLAB >= (2 * (short + long)) / 180, "thick enough not to sag");
});

const CORE_MARKS = ["A1", "B1", "A2"];
const coreWeight = (of("wall").filter((m) => m.core).map((m) => m.id).reduce((sum, id) => sum + elements[id].volume, 0)
  + [...new Set(of("flight").map((m) => m.id))].reduce((sum, id) => sum + elements[id].volume, 0)) * CONCRETE;

test("driven piles carry every column, and the core with the wind on it", () => {
  assert.ok(P.CAP.spacing >= 3 * P.PILE.size - 1e-9 && Math.min(...P.MAT.spacing) >= 3 * P.PILE.size, "three pile widths apart");
  const footing = P.CAP.size ** 2 * P.CAP.h * CONCRETE;
  for (const { mark } of P.COLUMNS.filter(({ mark: m }) => m !== "B2")) {
    const { dead, live } = loads[mark];
    const each = (dead + live + footing) / 4;
    assert.ok(each <= P.PILE.safe, `${mark}: ${each.toFixed(0)} kN a pile`);
  }
  const { x0, x1, z0, z1, h, piles, spacing } = P.MAT, count = piles[0] * piles[1];
  const onMat = [...CORE_MARKS, "B2"].reduce((sum, mark) => sum + loads[mark].dead + loads[mark].live, 0);
  const stairLive = 3 * (P.STAIR.x1 - P.STAIR.x0) * (P.STAIR.z1 - P.STAIR.z0) * P.ROOF;
  const each = (onMat + coreWeight + stairLive + (x1 - x0) * (z1 - z0) * h * CONCRETE) / count;
  // MR 7 table 1, town exposure, plus 15 %: all of it on the core.
  const steps = [[0, 10, 0.6], [10, 20, 0.8], [20, P.TOWER_TOP, 1.2]];
  const overturn = (width) => steps.reduce((sum, [a, b, q]) => sum + 1.15 * q * width * (b - a) * ((a + b) / 2 - P.MAT.top + h), 0);
  const plate = P.plateOf(P.BOX.from);
  const push = (n, s, other, width) => {
    const lines = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * s);
    return (overturn(width) * lines.at(-1)) / (other * lines.reduce((sum, v) => sum + v * v, 0));
  };
  const wind = Math.max(push(piles[0], spacing[0], piles[1], plate.z1 - plate.z0), push(piles[1], spacing[1], piles[0], plate.x1 - plate.x0));
  assert.ok(each <= P.PILE.safe, `${each.toFixed(0)} kN a pile`);
  assert.ok(each + 0.75 * wind <= P.PILE.safe, `${each.toFixed(0)} + ${wind.toFixed(0)} kN with wind`); // MR 7 cl. 6(2)
  assert.ok(each - wind > 0, "no pile is pulled out");
});

test("pile caps and the core's mat: bending, and no column or pile punches through (ACI 13.2, 13.4, 22.6)", () => {
  const pile = LIVE_FACTOR * P.PILE.safe; // kN: no pile is ever asked for more
  const inner = (h, m) => h * 1000 - m.cover * 1000 - 1.5 * m.bottom[0]; // the upper of the two bottom layers
  const punch = (around, d) => (PHI.shear * 0.33 * Math.sqrt(FC) * around * d) / 1000;
  const d = inner(P.CAP.h, STEEL.cap), dm = inner(P.MAT.h, STEEL.mat);
  const strength = (width) => bendStrength((width * area(STEEL.cap.bottom[0])) / STEEL.cap.bottom[1], width * 1000, d);
  const four = 2 * pile * (P.CAP.spacing / 2 - P.COLUMN / 2), pair = pile * (P.CAP.spacing / 2);
  assert.ok(four <= strength(P.CAP.size), `four piles: ${four.toFixed(0)} kNm of ${strength(P.CAP.size).toFixed(0)}`);
  assert.ok(pair <= strength(0.9), `two piles: ${pair.toFixed(0)} kNm of ${strength(0.9).toFixed(0)}`);
  assert.ok(4 * pile <= punch(4 * (P.COLUMN * 1000 + d), d), "column through the cap, as if every pile stood outside");
  const corner = 2 * ((P.CAP.size - P.CAP.spacing) * 500 + (P.PILE.size * 1000 + d) / 2);
  assert.ok(pile <= punch(corner, d), "corner pile through the cap");
  const { dead, live } = loads.B2;
  assert.ok(factored(dead, live) <= punch(4 * (P.COLUMN * 1000 + dm), dm), "column B2 through the mat");
});
test("raking columns: slender, but far from buckling, on two piles a pair", () => {
  const [low] = of("strut"), length = Math.hypot(...low.b.map((v, i) => v - low.a[i]));
  const overhang = P.plateOf(P.BOX.from).z1 - P.GRID_Z[2], prop = P.STRUT_FEET[0].z - P.GRID_Z[2];
  const deadFloor = slabDead + 1.5; // beams spread out
  const halves = [[P.plateOf(3).x0, 0.15], [0.15, P.plateOf(3).x1]];
  halves.forEach(([x0, x1]) => {
    // Balance about row 3: the floor's middle and the wall at its edge against the prop.
    const lift = (dead, live, wall) => ((dead + live) * overhang * (overhang / 2) + wall * overhang) / prop;
    const service = [3, 4, 5].reduce((sum, level) => sum + lift(deadFloor, level === 5 ? LIVE.terrace : LIVE.floor, level === 5 ? 1.1 : 4), 0) * (x1 - x0);
    const self = 2 * Math.PI * (P.STRUT / 2) ** 2 * length * CONCRETE;
    const piles = (service + self + P.CAP.size * 0.9 * P.CAP.h * CONCRETE) / 2;
    assert.ok(piles <= P.PILE.safe, `${piles.toFixed(0)} kN a pile`);
    const Pu = (1.6 * (service + self)) / 2;
    const EI = (0.4 * 4700 * Math.sqrt(FC) * ((Math.PI * (P.STRUT * 1000) ** 4) / 64)) / 1.6;
    const buckling = (Math.PI ** 2 * EI) / (length * 1000) ** 2 / 1000;
    assert.ok(Pu <= 0.4 * buckling, `${Pu.toFixed(0)} kN against ${buckling.toFixed(0)}`);
  });
  const [count, d] = STEEL.strut.main, ratio = (count * area(d)) / area(P.STRUT * 1000);
  assert.ok(ratio >= 0.01 && ratio <= 0.04);
});

test("minimum steel and cover in walls, caps, piles and the culvert (ACI 11.6, 13.3, 20.5)", () => {
  assert.ok((2 * area(STEEL.wall.face[0])) / (P.WALL * 1000 * STEEL.wall.face[1] * 1000) >= 0.0025);
  for (const [name, h] of [["cap", P.CAP.h], ["mat", P.MAT.h]]) {
    const { bottom, top, cover } = STEEL[name];
    assert.ok(area(bottom[0]) / bottom[1] + area(top[0]) / top[1] >= 0.0018 * h * 1e6, name);
    assert.ok(cover >= 0.075, "cast against the ground");
  }
  assert.ok((STEEL.pile.main[0] * area(STEEL.pile.main[1])) / (P.PILE.size * 1000) ** 2 >= 0.01);
  for (const name of ["columnLow", "columnHigh", "beam", "cantilever", "strut", "pile", "culvert"]) assert.ok(STEEL[name].cover >= 0.04, name);
  // Culvert roof: 0.9 m of fill and a lorry wheel spread through it.
  const { w, t, y, h } = P.CULVERT, fill = -(y + h), span = w - 2 * t;
  const wheel = (100 * 1.3) / ((0.5 + 2 * fill) * (0.25 + 2 * fill));
  const moment = (factored(fill * 20 + t * CONCRETE, wheel) * (span + t) ** 2) / 8;
  const { face, cover } = STEEL.culvert;
  const strength = bendStrength(area(face[0]) / face[1], 1000, t * 1000 - cover * 1000 - face[0] / 2);
  assert.ok(fill >= 0.6 && moment <= strength, `${moment.toFixed(0)} kNm/m of ${strength.toFixed(0)}`);
});

test("foundations keep clear of each other and of the street's services", () => {
  const boxes = [...of("cap"), ...of("mat"), ...of("culvert").slice(0, 1).map((m) => ({ ...m, x0: -99, x1: 99 }))];
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
    const apart = a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0 || a.y1 <= b.y0 || b.y1 <= a.y0;
    assert.ok(apart, `${elements[a.id].name} and ${elements[b.id].name}`);
  }
  for (const pile of of("pile")) {
    const host = boxes.find((c) => pile.x - 0.17 > c.x0 && pile.x + 0.17 < c.x1 && pile.z - 0.17 > c.z0 && pile.z + 0.17 < c.z1);
    assert.ok(host, `${elements[pile.id].name} sits under its cap`);
  }
});

test("the take-off reads like a real concrete building", () => {
  const bars = barsOf(members);
  const total = takeOff(elements, members, bars);
  for (const { a, b, d } of bars) assert.ok([...a, ...b].every(Number.isFinite) && [9, 10, 12, 16, 20, 25].includes(d));
  const ratio = total.steel / total.concrete;
  assert.ok(ratio > 90 && ratio < 220, `${ratio.toFixed(0)} kg of steel to a cubic metre`);
  if (process.env.SHOW) console.log(total, loads);
});
