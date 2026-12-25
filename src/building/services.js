// Building services: water, drainage, cooling, fire protection and power. Every pipe, duct and tray is
// also noted in `runs`, so tests/services.test.js can check that nothing passes through the structure
// or through another system, and that drains fall the right way.
import { BOX, DUCT_BANK, LEVELS, LIFT, ROOF, WALL } from "./plan.js";
import { FIXTURES, WASH } from "./interior.js";
import { S } from "./skins.js";

export const SOIL_FALL = 0.1; // DN100 soil pipes fall 1:10 (ministerial regulation no. 63, clause 8)
const FLOOR_SOIL = -5.2; // line of the soil pipe under every washroom
// Heights under the lowest beam: sprinklers just below it, then chilled water, then the cable tray.
export const ZONES = { sprinkler: -0.06, outer: -0.16, chilled: -0.18, tray: -0.3 };
const STACK_FOOT = -0.41; // where the stack turns into the drain
const STACK = { x: 1.98, z: FLOOR_SOIL }, VENT = { x: 2.26, z: FLOOR_SOIL };
const DOWN = { x: 1.95, z: -4.8 }, UP = { x: 2.22, z: -4.8 }; // cold water: tank to taps, pumps to tank
const CHILLED = [{ x: 2, z: -4.42 }, { x: 2.24, z: -4.42 }];
const RISER = { x: -4.28, z: 0.78 }; // fire main, in the corner by the stair door
const POWER = { x: 7.1, z: -2.24 };
const TANK = { x: 0.6, y: -1.95, z: -10.5, r: 0.85, length: 4 };
export const GROUND_TANK = { x0: 10.6, x1: 13.4, y0: 0.15, y1: 2.15, z0: -6, z1: -3.8 };

export function buildServices(kit, runs) {
  // One pipe through a list of points, with a rounded elbow at each corner.
  const pipe = (system, skin, points, r, more = {}) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      kit.tube(skin, a, b, r, more.sides ?? 10);
      runs.push({ system, a, b, r, ...more });
      if (i) kit.loft(skin, [[a[1] - r * 1.15, 0.004, 0.004, a[0], a[2]], [a[1] - r * 0.7, r, r, a[0], a[2]], [a[1], r * 1.25, r * 1.25, a[0], a[2]], [a[1] + r * 0.7, r, r, a[0], a[2]], [a[1] + r * 1.15, 0.004, 0.004, a[0], a[2]]], { sides: 10 });
    }
  };
  const part = (layer, kind, name, storey, draw, more) => kit.part({ layer, kind, name, storey, ...more }, draw);
  const roof = LEVELS[ROOF];

  for (let s = 0; s < ROOF; s++) storeyServices(s);
  risers();
  underground();
  roofPlant();

  function storeyServices(s) {
    const y = LEVELS[s], beam = LEVELS[s + 1] - 0.6, box = s >= BOX.from && s < BOX.to;

    // ---- Drains hang under the washroom floor and fall to the stack ----
    part("plumbing", "Soil pipe", `DN100, storey ${s + 1}`, s, () => {
      const x0 = WASH.x0 + 0.02 + WASH.stall.w / 2, z = FLOOR_SOIL;
      const end = s ? STACK.x : TANK.x, high = s ? y - 0.28 : y - 0.48; // at ground level it runs straight to the drain
      const pipeEnd = high - (end - x0) * SOIL_FALL;
      // At ground level whatever is beyond the drain joins the stretch that falls back to it from the stack.
      const low = (x) => (x > end ? pipeEnd + ((STACK_FOOT - pipeEnd) * (x - end)) / (STACK.x - end) : high - (x - x0) * SOIL_FALL);
      pipe("soil", S.soil, [[x0, high, z], [end, low(end), z]], 0.055, { fall: true });
      for (let i = 0; i < FIXTURES.women.toilets; i++) {
        const x = x0 + i * (WASH.stall.w + 0.03);
        pipe("soil", S.soil, [[x, low(x), z], [x, y + 0.1, z]], 0.055);
      }
      const men = WASH.split + 0.055 + WASH.stall.w / 2;
      pipe("soil", S.soil, [[men, low(men), z], [men, y + 0.1, z]], 0.055);
      pipe("soil", S.soil, [[2.3, y - 0.2, -2.8], [2.3, y - 0.22, -3.8], [1.68, y - 0.24, -4.2], [1.68, y - 0.26, -4.9], [STACK.x, y - 0.3, z]], 0.028, { fall: true }); // urinals
      pipe("soil", S.soil, [[-1.15, y - 0.2, -2.4], [-1.15, low(-1.15), z]], 0.028, { fall: true }); // basins
      pipe("soil", S.soil, [[1, y - 0.2, -3.45], [1, low(1), z]], 0.028, { fall: true });
    }, { spec: "Falls 1:10 to the stack" });

    // ---- Cold water to the washrooms ----
    part("plumbing", "Cold water", `Storey ${s + 1}`, s, () => {
      const high = beam - 0.12;
      pipe("water", S.waterCold, [[DOWN.x, y + 0.5, DOWN.z], [1.7, y + 0.5, DOWN.z], [1.7, y + 0.5, -5.68], [-1.9, y + 0.5, -5.68]], 0.02);
      pipe("water", S.waterCold, [[DOWN.x, high, DOWN.z], [-0.4, high, DOWN.z], [-0.4, high, WASH.z1], [-0.4, y + 0.6, WASH.z1], [-1.8, y + 0.6, WASH.z1]], 0.02);
      pipe("water", S.waterCold, [[WASH.split, high, DOWN.z], [WASH.split, y + 0.6, DOWN.z], [WASH.split, y + 0.6, -3.2]], 0.02);
    });

    // ---- Cooling: a fan coil unit hangs in each bay, up between the beams ----
    const water = beam + ZONES.chilled, west = -3.4, east = 5, lines = [-1.2, -1.42];
    part("services", "Chilled water", `Flow and return, storey ${s + 1}`, s, () => {
      CHILLED.forEach(({ x, z }, k) => {
        const line = lines[k], dx = k * 0.22, unit = 1.84, far = 6.38, y1 = beam + 0.2;
        pipe("chilled", S.chilled, [[x, water, z], [x, water, line]], 0.05);
        pipe("chilled", S.chilled, [[west - dx, water, line], [east + dx, water, line]], 0.05);
        const drop = (x, z0, z1) => pipe("chilled", S.chilled, [[x, water, z0], [x, water, z1], [x, y1, z1]], 0.05);
        drop(west - dx, line, unit);
        drop(east + dx, line, unit);
        drop(east + dx, line, -1.94);
        if (!box) return;
        drop(west - dx, unit, far);
        drop(east + dx, unit, far);
      });
    }, { spec: "7 °C out, 12 °C back" });
    const units = [[-5, 2.2, 1], [5.1, 2.2, 1], [5.1, -2.3, -1], ...(box ? [[-4.6, 6.75, 0], [5.4, 6.75, 0]] : [])];
    units.forEach(([x, z, dir], i) => part("services", "Fan coil unit", `FCU-${s + 1}.${i + 1}`, s, () => {
      const top = LEVELS[s + 1] - 0.2, mid = top - 0.16;
      kit.block(S.duct, x, top - 0.32, z, 1.2, 0.32, 0.55);
      for (const dx of [-0.5, 0.5]) kit.bar(S.steel, [x + dx, top, z], [x + dx, top + 0.05, z], 0.02);
      runs.push({ system: "air", a: [x - 0.6, mid, z], b: [x + 0.6, mid, z], r: 0.28, flat: 0.16 });
      if (dir) {
        const z0 = z + dir * 0.28, z1 = z + dir * 2.7;
        kit.box(S.duct, x - 0.28, mid - 0.13, z0, x + 0.28, mid + 0.13, z1);
        for (let k = 0; k < 4; k++) kit.box(S.charcoal, x - 0.29, mid - 0.14, z0 + dir * 0.55 * (k + 0.5), x + 0.29, mid + 0.14, z0 + dir * (0.55 * (k + 0.5) + 0.02));
        for (const k of [0.35, 0.85]) kit.block(S.white, x, mid - 0.16, z0 + dir * 2.4 * k, 0.45, 0.03, 0.45);
        runs.push({ system: "air", a: [x, mid, z0], b: [x, mid, z1], r: 0.28, flat: 0.13 });
      } else {
        kit.box(S.duct, x + 0.6, mid - 0.13, z - 0.25, x + 1.6, mid + 0.13, z + 0.25);
        kit.block(S.white, x + 1.2, mid - 0.16, z, 0.45, 0.03, 0.4);
        runs.push({ system: "air", a: [x + 0.6, mid, z], b: [x + 1.6, mid, z], r: 0.25, flat: 0.13 });
      }
    }));

    // ---- Sprinklers and the hose cabinet ----
    part("services", "Sprinkler pipework", `Storey ${s + 1}`, s, () => {
      const h = beam + ZONES.sprinkler, low = beam + ZONES.outer;
      const line = (points, r = 0.02) => pipe("sprinkler", S.fire, points, r, { sides: 8 });
      const heads = [];
      const row = (z, xs, height = h) => xs.forEach((x) => heads.push([x, height, z]));
      line([[RISER.x, h, 5.2], [RISER.x, h, -0.45], [7, h, -0.45]], 0.03);
      line([[-7, h, 2.2], [-2.6, h, 2.2]]);
      line([[-7, h, 5.2], [7, h, 5.2]]);
      line([[6.2, h, -0.45], [6.2, h, 5.2]]);
      line([[3.2, h, 2.2], [7, h, 2.2]]);
      line([[6.2, h, -0.45], [6.2, h, -4.2]]);
      line([[3.6, h, -0.45], [3.6, h, -4.2]]);
      line([[-3.2, h, -0.45], [-3.2, h, -2.4]]);
      line([[-1.35, h, -0.45], [-1.35, h, WASH.z1 + 0.14], [-1.35, y + 1.35, WASH.z1 + 0.14]]); // hose cabinet
      row(2.2, [-7, -4.8, -2.6, 3.2, 7]);
      row(5.2, [-7, -3.5, 0, 3.5, 7]);
      row(-0.45, [-3.2, 0.2, 3.6, 7]);
      row(-4.2, [3.6, 6.2]);
      row(-2.4, [-3.2]);
      if (box) {
        line([[RISER.x, h, 5.2], [RISER.x, h, 6.3], [RISER.x, low, 6.3], [RISER.x, low, 7.3]]);
        line([[-7, low, 7.3], [8.8, low, 7.3], [8.8, low, -4.2]]);
        row(7.3, [-7, -3.5, 0, 3.5, 7], low);
        for (const z of [4.4, 1.4, -1.6, -4.2]) heads.push([8.8, low, z]);
      }
      for (const [x, top, z] of heads) {
        kit.tube(S.chrome, [x, top - 0.02, z], [x, top - 0.09, z], 0.012, 6);
        kit.tube(S.chrome, [x, top - 0.09, z], [x, top - 0.1, z], 0.03, 8);
      }
      runs.heads = [...(runs.heads ?? []), ...heads.map(([x, , z]) => ({ s, x, z }))];
    });

    // ---- Power ----
    part("services", "Cable tray", `Storey ${s + 1}`, s, () => {
      const h = beam + ZONES.tray, z = -1.75;
      const tray = (a, b, across) => {
        const [x0, x1, z0, z1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
        const [ex, ez] = across ? [0.15, 0] : [0, 0.15];
        kit.box(S.tray, x0 - ex, h - 0.03, z0 - ez, x1 + ex, h - 0.02, z1 + ez);
        for (const side of [-1, 1]) kit.box(S.tray, x0 + (across ? side * 0.15 - 0.006 : 0), h - 0.03, z0 + (across ? 0 : side * 0.15 - 0.006), across ? x0 + side * 0.15 + 0.006 : x1, h + 0.03, across ? z1 : z0 + side * 0.15 + 0.006);
        for (const o of [-0.08, 0, 0.08]) kit.tube(S.black, across ? [x0 + o, h, z0] : [x0, h, z0 + o], across ? [x0 + o, h, z1] : [x1, h, z0 + o], 0.018, 6);
        runs.push({ system: "power", a: [a[0], h, a[1]], b: [b[0], h, b[1]], r: 0.15, flat: 0.03 });
      };
      tray([-3.7, z], [POWER.x, z]);
      tray([POWER.x, z], [POWER.x, POWER.z], true);
      if (s) kit.block(S.grey, POWER.x, y + 1.1, -2.52, 0.45, 0.9, 0.14); // distribution board in its cupboard
    });
  }

  function risers() {
    for (let s = 0; s < ROOF; s++) {
      const y0 = s ? LEVELS[s] : -0.05, y1 = LEVELS[s + 1], last = s === ROOF - 1;
      part("plumbing", "Soil stack and vent", `Shaft, storey ${s + 1}`, s, () => {
        pipe("soil", S.soil, [[STACK.x, s ? y0 : STACK_FOOT, STACK.z], [STACK.x, last ? LEVELS[s] - 0.2 : y1, STACK.z]].filter(([, y], i, l) => i === 0 || y > l[0][1]), 0.055);
        pipe("vent", S.white, [[VENT.x, y0 + 0.4, VENT.z], [VENT.x, last ? roof + 1.2 : y1, VENT.z]], 0.04);
      }, { spec: "Vent opens above the roof" });
      part("plumbing", "Cold water risers", `Shaft, storey ${s + 1}`, s, () => {
        pipe("water", S.waterCold, [[DOWN.x, y0 + 0.4, DOWN.z], [DOWN.x, last ? roof + 0.35 : y1, DOWN.z]], 0.03);
        pipe("water", S.waterCold, [[UP.x, s ? y0 : -0.525, UP.z], [UP.x, last ? roof + 0.6 : y1, UP.z]], 0.025);
      });
      part("services", "Chilled water risers", `Shaft, storey ${s + 1}`, s, () => {
        for (const { x, z } of CHILLED) pipe("chilled", S.chilled, [[x, s ? y0 : LEVELS[1] - 0.6 + ZONES.chilled, z], [x, last ? roof + 0.3 : y1, z]], 0.055);
      });
      part("services", "Fire main", `Riser, storey ${s + 1}`, s, () => pipe("sprinkler", S.fire, [[RISER.x, s ? y0 : -0.53, RISER.z], [RISER.x, last ? y1 - 0.66 : y1, RISER.z]], 0.055));
      part("services", "Power riser", `Storey ${s + 1}`, s, () => {
        const low = s ? y0 : LEVELS[1] - 0.6 + ZONES.tray;
        kit.box(S.tray, POWER.x - 0.15, low, POWER.z - 0.035, POWER.x + 0.15, last ? LEVELS[s] + 3 : y1, POWER.z - 0.025);
        for (const o of [-0.08, 0, 0.08]) kit.tube(S.black, [POWER.x + o, low, POWER.z], [POWER.x + o, last ? LEVELS[s] + 3 : y1, POWER.z], 0.02, 6);
        runs.push({ system: "power", a: [POWER.x, low, POWER.z], b: [POWER.x, last ? LEVELS[s] + 3 : y1, POWER.z], r: 0.15, flat: 0.035 });
      });
    }
    // From the switchboard up to the tray.
    part("services", "Power cables", "Switchboard to riser", 0, () => {
      const h = LEVELS[1] - 0.6 + ZONES.tray;
      pipe("power", S.black, [[6.2, LEVELS[0] + 2.08, -3.25], [6.2, h, -3.25], [6.2, h, -1.75]], 0.045);
    });
    // Rainwater from the roof, clear of windows and doors.
    [[2.56, -6.08], [-8.08, 3.45]].forEach(([x, z], i) => part("plumbing", "Rainwater pipe", `RWP-${i + 1}`, 0, () => {
      pipe("rain", S.charcoal, [[x, roof - 0.35, z], [x, 0.12, z]], 0.055);
      for (const y of LEVELS.slice(1)) kit.block(S.steel, x, y - 0.6, z, 0.14, 0.04, 0.14);
      kit.block(S.charcoal, x, roof - 0.4, z, 0.26, 0.28, 0.2);
    }));
  }

  function underground() {
    const inlet = LEVELS[0] - 0.48 - (TANK.x - (WASH.x0 + 0.02 + WASH.stall.w / 2)) * SOIL_FALL;
    part("plumbing", "Drain", "Washrooms to treatment tank", 0, () => {
      pipe("soil", S.soil, [[STACK.x, STACK_FOOT, STACK.z], [TANK.x, inlet, STACK.z]], 0.055, { fall: true });
      const end = inlet - 0.5;
      pipe("soil", S.soil, [[TANK.x, inlet, STACK.z], [TANK.x, end, TANK.z + 0.3], [TANK.x, -1.4, TANK.z + 0.3]], 0.055, { fall: true });
    }, { spec: "Falls 1:10", below: true });
    part("plumbing", "Drain", "Accessible toilet to treatment tank", 0, () => {
      pipe("soil", S.soil, [[6.3, 0.25, -5.2], [6.3, -0.5, -5.2], [2, -1.17, TANK.z + 0.3], [2, -1.4, TANK.z + 0.3]], 0.055, { fall: true });
      pipe("soil", S.soil, [[5.35, -0.05, -3.72], [6.3, -0.4, -5.2]], 0.028, { fall: true }); // its basin
    }, { below: true });
    part("plumbing", "Wastewater treatment tank", "Below the back yard", 0, () => {
      const { x, y, z, r, length } = TANK, h = length / 2;
      kit.loft(S.soil, [[x - h - 0.12, 0.2, 0.2], [x - h - 0.06, r * 0.8, r * 0.8], [x - h + 0.1, r, r], [x + h - 0.1, r, r], [x + h + 0.06, r * 0.8, r * 0.8], [x + h + 0.12, 0.2, 0.2]].map(([t, a, b]) => [t, a, b, z, y]), { sides: 24, lie: true });
      for (const dx of [-1.2, 1.2]) {
        kit.tube(S.charcoal, [x + dx, y + r - 0.05, z], [x + dx, 0.02, z], 0.3, 18);
        kit.tube(S.steel, [x + dx, 0.02, z], [x + dx, 0.05, z], 0.34, 18);
      }
    }, { spec: "9 m³", below: true });
    part("plumbing", "Treated water drain", "To the culvert", 0, () => {
      const x0 = TANK.x + TANK.length / 2, corner = 13.5, end = 13.95, length = corner - x0 + end - TANK.z, high = -1.35, low = -2.1;
      pipe("drain", S.grey, [[x0, high, TANK.z], [corner, high + ((low - high) * (corner - x0)) / length, TANK.z], [corner, low, end]], 0.09, { fall: true, gentle: true });
    }, { spec: "Falls 1:45", below: true });

    part("plumbing", "Water main", "Under the street", 0, () => pipe("water", S.waterCold, [[-18.4, -0.85, 12.4], [18.4, -0.85, 12.4]], 0.08), { below: true });
    part("plumbing", "Water service", "Meter to ground tank", 0, () => {
      pipe("water", S.waterCold, [[12.7, -0.85, 12.4], [12.7, -0.6, 9.2], [12.7, 0.45, 9.2], [12.7, 0.45, 8.6], [12.7, -0.6, 8.6], [12.7, -0.6, -3.5], [12.7, 1.9, -3.5], [12.7, 1.9, -3.85]], 0.03);
      kit.block(S.waterCold, 12.7, 0.36, 8.9, 0.14, 0.18, 0.2);
    }, { below: true });
    part("plumbing", "Water tank", "Ground tank", 0, () => {
      const { x0, x1, y0, y1, z0, z1 } = GROUND_TANK;
      kit.box(S.concrete, x0 - 0.25, 0, z0 - 0.25, x1 + 0.25, y0, z1 + 0.25);
      kit.box(S.steel, x0, y0 + 0.1, z0, x1, y1, z1);
      for (let x = x0; x <= x1 + 0.01; x += 0.7) for (const z of [z0 - 0.02, z1 + 0.02]) kit.box(S.grey, x - 0.02, y0 + 0.05, z - 0.02, x + 0.02, y1, z + 0.02);
      for (let z = z0; z <= z1 + 0.01; z += 0.733) for (const x of [x0 - 0.02, x1 + 0.02]) kit.box(S.grey, x - 0.02, y0 + 0.05, z - 0.02, x + 0.02, y1, z + 0.02);
      for (const y of [y0 + 0.75, y0 + 1.4]) for (const z of [z0 - 0.02, z1 + 0.02]) kit.box(S.grey, x0, y - 0.02, z - 0.02, x1, y + 0.02, z + 0.02);
    }, { spec: "12 m³, bolted steel panels" });
    part("plumbing", "Pumps", "Booster and fire pump", 0, () => {
      kit.box(S.concrete, 10.3, 0, -3.3, 13, 0.15, -2);
      [[12.2, S.waterCold], [11.5, S.waterCold], [10.75, S.fire]].forEach(([x, skin]) => {
        kit.tube(skin, [x, 0.4, -3], [x, 0.4, -2.45], 0.13, 16);
        kit.tube(S.charcoal, [x, 0.4, -2.45], [x, 0.4, -2.15], 0.17, 16);
        kit.block(S.charcoal, x, 0.15, -2.6, 0.3, 0.14, 0.7);
        kit.tube(skin, [x, 0.4, -3.8], [x, 0.4, -3], 0.04, 10);
      });
    });
    part("plumbing", "Rising main", "Pumps to roof tank", 0, () => pipe("water", S.waterCold, [
      [12.2, 0.4, -3.05], [12.2, 0.75, -3.05], [10.35, 0.75, -3.05], [10.35, -0.525, -3.05], [10.35, -0.525, -6.9], [4.2, -0.525, -6.9], [4.2, -0.525, UP.z], [UP.x, -0.525, UP.z],
    ], 0.025), { below: true });
    part("services", "Fire main", "Pump to riser", 0, () => pipe("sprinkler", S.fire, [
      [10.75, 0.4, -2.1], [10.75, -0.53, -2.1], [RISER.x, -0.53, -2.1], [RISER.x, -0.53, RISER.z], [RISER.x, -0.53, 6.4], [RISER.x, 0.8, 6.4], [RISER.x, 0.8, 6.6],
    ], 0.055), { below: true });
    part("services", "Fire brigade inlet", "Two way", 0, () => {
      for (const dx of [-0.11, 0.11]) kit.tube(S.fire, [RISER.x, 0.8, 6.55], [RISER.x + dx, 0.82, 6.78], 0.05, 12);
      for (const dx of [-0.11, 0.11]) kit.tube(S.chrome, [RISER.x + dx, 0.82, 6.78], [RISER.x + dx, 0.82, 6.82], 0.055, 12);
    });

    // ---- Power in from the street ----
    const cable = (points, r, name, spec) => part("services", "Underground cable", name, 0, () => pipe("power", S.black, points, r), { spec, below: true });
    const [, mh] = DUCT_BANK.manholes;
    cable([[mh, DUCT_BANK.y, DUCT_BANK.z - 1.03], [mh, DUCT_BANK.y, 7.9], [15.6, -1.5, 7.9], [15.6, 0.2, 7.9]], 0.06, "Medium voltage to transformer", "In ducts, warning tape above");
    cable([[15, 0.2, 7.1], [15, -0.8, 7.1], [9.3, -0.8, 7.1], [9.3, -0.8, -3.25], [6.2, -0.8, -3.25], [6.2, 0.2, -3.25]], 0.05, "Low voltage to switchboard");
    part("services", "Transformer", "Pad mounted", 0, () => {
      kit.box(S.concrete, 14.2, -0.3, 6.5, 16.6, 0.2, 8.4);
      kit.box(S.cabinetGreen, 14.5, 0.2, 6.8, 16.3, 1.6, 8);
      kit.box(S.charcoal, 14.48, 1.6, 6.78, 16.32, 1.66, 8.02);
      for (let i = 0; i < 9; i++) kit.box(S.charcoal, 14.6 + i * 0.19, 0.35, 6.68, 14.64 + i * 0.19, 1.45, 6.8);
      kit.box(S.tray, 15.2, 0.9, 8, 15.6, 1.2, 8.012); // warning sign
    });
  }

  function roofPlant() {
    const base = roof + 0.12;
    const back = [3.6, 6.2].map((x, i) => {
      part("services", "Air-cooled chiller", `CH-${i + 1}`, ROOF, () => {
        const w = 1.95, d = 2.1, z = -3.2;
        for (const dz of [-0.85, 0.85]) kit.block(S.concrete, x, roof, z + dz, w, 0.12, 0.25);
        kit.block(S.white, x, base, z, w, 0.45, d);
        kit.block(S.charcoal, x, base + 0.45, z, w - 0.12, 1.15, d - 0.12);
        for (let k = 0; k < 9; k++) for (const side of [-1, 1]) kit.block(S.grey, x + side * (w / 2 - 0.04), base + 0.5 + k * 0.12, z, 0.02, 0.05, d - 0.1);
        kit.block(S.white, x, base + 1.6, z, w, 0.14, d);
        for (const dx of [-0.47, 0.47]) for (const dz of [-0.5, 0.5]) {
          kit.tube(S.charcoal, [x + dx, base + 1.74, z + dz], [x + dx, base + 1.92, z + dz], 0.42, 24, 0.42, false);
          kit.tube(S.black, [x + dx, base + 1.74, z + dz], [x + dx, base + 1.75, z + dz], 0.42, 24);
          kit.at(x + dx, base + 1.86, z + dz, 0, () => {
            kit.tube(S.fan, [0, -0.03, 0], [0, 0.03, 0], 0.08, 10);
            for (let k = 0; k < 5; k++) kit.at(0, 0, 0, (k / 5) * 2 * Math.PI, () => kit.bar(S.fan, [0.05, 0, 0], [0.38, 0, 0], 0.15, 0.012));
          });
        }
      });
      return x;
    });
    part("services", "Chilled water", "Roof mains", ROOF, () => {
      CHILLED.forEach(({ x, z }, k) => {
        const h = roof + 0.3, line = -1.65 + k * 0.25;
        pipe("chilled", S.chilled, [[x, h, z], [x, h, line], [back[1] - 0.3 + k * 0.6, h, line], [back[1] - 0.3 + k * 0.6, h, -2.15]], 0.055);
        pipe("chilled", S.chilled, [[back[0] - 0.3 + k * 0.6, h, line], [back[0] - 0.3 + k * 0.6, h, -2.15]], 0.055);
      });
    });
    const tank = { x: (LIFT.x0 + LIFT.x1 + WALL) / 2, z: (LIFT.z0 + LIFT.z1) / 2 }, on = roof + 1.8;
    part("plumbing", "Water tank", "Roof tank on the lift shaft", ROOF, () => {
      kit.block(S.steel, tank.x, on, tank.z, 1.7, 0.1, 1.5);
      kit.loft(S.steel, [[on + 0.1, 0.72, 0.72], [on + 0.2, 0.78, 0.78], [on + 1.75, 0.78, 0.78], [on + 1.95, 0.4, 0.4], [on + 2, 0.18, 0.18]].map(([h, a, b]) => [h, a, b, tank.x, tank.z]), { sides: 28 });
      for (const h of [0.5, 0.9, 1.3]) kit.tube(S.grey, [tank.x, on + h, tank.z], [tank.x, on + h + 0.04, tank.z], 0.795, 28);
    }, { spec: "3 m³, standing on the lift walls" });
    part("plumbing", "Cold water", "Roof tank pipework", ROOF, () => {
      pipe("water", S.waterCold, [[UP.x, roof + 0.6, UP.z], [-1.95, roof + 0.6, UP.z], [-1.95, on + 1.6, UP.z], [-2.5, on + 1.6, UP.z]], 0.025);
      pipe("water", S.waterCold, [[DOWN.x, roof + 0.35, DOWN.z], [-1.75, roof + 0.35, DOWN.z], [-1.75, on + 0.3, DOWN.z], [-2.5, on + 0.3, DOWN.z]], 0.03);
    });
    // Solar panels face the street, which is south, at 14 degrees: about Bangkok's latitude.
    const tilt = (14 * Math.PI) / 180, w = 1.13, d = 1.72;
    [[2.95, 4, "PV-1"], [-7.55, 4, "PV-2"]].forEach(([x0, count, name]) => part("services", "Solar panels", name, ROOF, () => {
      for (const z of [1.7, 3.9]) for (let i = 0; i < count; i++) {
        const a = x0 + i * (w + 0.03), y1 = roof + 0.3, y2 = y1 + d * Math.sin(tilt), z1 = z + d * Math.cos(tilt);
        const face = (dy, skin, inset) => kit.sheet(skin, [[a + inset, y1 + dy + inset * 0.25, z1 - inset], [a + w - inset, y1 + dy + inset * 0.25, z1 - inset], [a + w - inset, y2 + dy - inset * 0.25, z + inset], [a + inset, y2 + dy - inset * 0.25, z + inset]]);
        face(0, S.steel, 0);
        face(0.006, S.pv, 0.02);
        for (let k = 1; k < 6; k++) kit.bar(S.grey, [a + (w * k) / 6, y1 + 0.008, z1 - 0.03], [a + (w * k) / 6, y2 + 0.008, z + 0.03], 0.006, 0.003);
        for (const dx of [0.2, w - 0.2]) {
          kit.bar(S.steel, [a + dx, roof, z + 0.15], [a + dx, y2 - 0.05, z + 0.15], 0.035);
          kit.bar(S.steel, [a + dx, roof, z1 - 0.15], [a + dx, y1 + 0.02, z1 - 0.15], 0.035);
        }
      }
    }, { spec: "Facing south at 14°" }));
    // The lift's rails stay with the building; its car moves (scene/life.js).
    part("services", "Lift guide rails", "LIFT-1", 0, () => {
      for (const x of [LIFT.x0 + WALL + 0.09, LIFT.x1 - WALL - 0.09]) kit.box(S.steel, x - 0.03, -1.4, -4.85, x + 0.03, roof + 1.4, -4.75);
    });
  }
}
