// Foundations, frame, floors and core. Every reinforced member is also noted in `members`, which is what
// rebar.js puts the steel in.
import { cutOut } from "./kit.js";
import {
  ATRIUM, BEAM, BOX, CANTILEVER, CAP, COLUMN, COLUMNS, CULVERT, DUCT_BANK, GRID_X, GRID_Z, LEVELS, LIFT, MAT, PILE,
  ROOF, SHAFT, SITE, SLAB, STAIR, STAIR_DOOR, STRUT, STRUT_FEET, TOWER_TOP, WALL, plateOf, risersIn,
} from "./plan.js";
import { S } from "./skins.js";

const LETTERS = ["A", "B", "C", "D"];

// A straight wall; openings are [from, to, sill, head], along the wall and up from its foot.
export function wallWithOpenings(kit, skin, { axis, at, from, to, y0, y1, thick }, openings = []) {
  const box = (a, b, low, high) => {
    if (b - a < 0.01 || high - low < 0.01) return;
    if (axis === "x") kit.box(skin, a, low, at - thick / 2, b, high, at + thick / 2);
    else kit.box(skin, at - thick / 2, low, a, at + thick / 2, high, b);
  };
  let start = from;
  for (const [a, b, sill, head] of [...openings].sort((p, q) => p[0] - q[0])) {
    box(start, a, y0, y1);
    box(a, b, y0, y0 + sill);
    box(a, b, y0 + head, y1);
    start = b;
  }
  box(start, to, y0, y1);
}

export function buildStructure(kit, members) {
  const part = (info, draw) => kit.part({ drawn: true, ...info }, draw);
  const grid = (count, spacing) => Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * spacing);

  foundations();
  underTheStreet();
  LEVELS.forEach((y, level) => {
    floor(y, level);
    if (level < ROOF) columnsOf(level);
  });
  rakingColumns();
  core();

  // ---- Below ground ----
  function foundations() {
    const footing = ({ type, kind, name, x0, x1, z0, z1, top, h, piles }) => {
      const y0 = top - h, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
      const id = part({ layer: "ground", kind, name }, () => {
        kit.box(S.concreteDark, x0, y0, z0, x1, top, z1);
        kit.box(S.blinding, x0 - 0.1, y0 - 0.05, z0 - 0.1, x1 + 0.1, y0, z1 + 0.1);
      });
      members.push({ id, type, x0, x1, z0, z1, y0, y1: top });
      piles.forEach(([px, pz], n) => {
        const foot = y0 - PILE.length;
        const pid = part({ layer: "ground", kind: "Driven pile", name: `P-${name}.${n + 1}` }, () => {
          kit.block(S.concreteDark, x + px, foot, z + pz, PILE.size, PILE.length, PILE.size);
          // Two lengths, welded together at a steel end plate.
          kit.block(S.steel, x + px, y0 - PILE.splice - 0.05, z + pz, PILE.size + 0.02, 0.1, PILE.size + 0.02);
        });
        members.push({ id: pid, type: "pile", x: x + px, z: z + pz, y0: foot, y1: y0 + 0.1, b: PILE.size });
      });
    };
    const around = (x, z, w, d) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    const pair = CAP.spacing / 2;
    const onMat = ({ x, z }) => x < MAT.x1 && z < MAT.z1;

    for (const column of COLUMNS) {
      const { x, z, mark } = column;
      const top = onMat(column) ? MAT.top : CAP.top;
      if (!onMat(column)) {
        footing({
          type: "cap", kind: "Pile cap", name: `PC-${mark}`, ...around(x, z, CAP.size, CAP.size), top, h: CAP.h,
          piles: [-pair, pair].flatMap((px) => [-pair, pair].map((pz) => [px, pz])),
        });
      }
      const id = part({ layer: "ground", kind: "Stub column", name: `C-${mark}` }, () =>
        kit.block(S.concreteDark, x, top, z, COLUMN, LEVELS[0] - SLAB - top, COLUMN));
      members.push({ id, type: "columnLow", x, z, y0: top - 0.7, y1: LEVELS[0] - SLAB, b: COLUMN });
    }
    STRUT_FEET.forEach(({ x, z }, i) => footing({
      type: "cap", kind: "Pile cap", name: `PC-S${i + 1}`, ...around(x, z, CAP.size, 0.9), top: CAP.top, h: CAP.h,
      piles: [[-pair, 0], [pair, 0]],
    }));
    footing({
      type: "mat", kind: "Core mat", name: "MAT-1", ...MAT,
      piles: grid(MAT.piles[0], MAT.spacing[0]).flatMap((px) => grid(MAT.piles[1], MAT.spacing[1]).map((pz) => [px, pz])),
    });
  }

  // A box culvert under the road, and a cable duct bank with its manholes under the pavement.
  function underTheStreet() {
    const { z: cz, y: cy, w, h, t } = CULVERT;
    const pours = 12, length = (SITE.x1 - SITE.x0 - 1) / pours;
    for (let i = 0; i < pours; i++) {
      const x0 = SITE.x0 + 0.5 + i * length, x1 = x0 + length - 0.02;
      const id = part({ layer: "ground", kind: "Box culvert", name: `BC-${i + 1}` }, () => {
        kit.box(S.concrete, x0, cy, cz - w / 2, x1, cy + t, cz + w / 2);
        kit.box(S.concrete, x0, cy + h - t, cz - w / 2, x1, cy + h, cz + w / 2);
        kit.box(S.concrete, x0, cy + t, cz - w / 2, x1, cy + h - t, cz - w / 2 + t);
        kit.box(S.concrete, x0, cy + t, cz + w / 2 - t, x1, cy + h - t, cz + w / 2);
      });
      members.push({ id, type: "culvert", x0, x1, y0: cy, y1: cy + h, z0: cz - w / 2, z1: cz + w / 2, t });
    }

    const { z, y, w: bw, h: bh, manholes } = DUCT_BANK;
    const mw = 3, md = 1.9, my0 = -2.8, my1 = -0.5, wall = 0.2;
    const ducts = [-0.13, 0.13].flatMap((dy) => [-0.26, 0, 0.26].map((dz) => [y + dy, z + dz]));
    const ends = [SITE.x0 + 0.5, ...manholes.flatMap((x) => [x - mw / 2, x + mw / 2]), SITE.x1 - 0.5];
    for (let i = 0; i < ends.length; i += 2) {
      part({ layer: "ground", kind: "Cable duct bank", name: `DB-${i / 2 + 1}`, spec: "2 × 3 ducts DN150 in concrete" }, () =>
        kit.box(S.concrete, ends[i], y - bh / 2, z - bw / 2, ends[i + 1], y + bh / 2, z + bw / 2));
      part({ layer: "services", kind: "Cable ducts", name: "DN150" }, () => {
        for (const [dy, dz] of ducts) kit.tube(S.conduit, [ends[i], dy, dz], [ends[i + 1], dy, dz], 0.075, 10);
      });
    }
    manholes.forEach((x, n) => {
      const id = part({ layer: "ground", kind: "Cable manhole", name: `MH-${n + 1}` }, () => {
        kit.box(S.concrete, x - mw / 2, my0, z - md / 2, x + mw / 2, my0 + wall, z + md / 2);
        kit.box(S.concrete, x - mw / 2, my1 - wall, z - md / 2, x + mw / 2, my1, z + md / 2);
        for (const side of [-1, 1]) {
          const edge = z + side * (md / 2 - wall / 2), end = x + side * (mw / 2 - wall / 2);
          kit.box(S.concrete, x - mw / 2, my0 + wall, edge - wall / 2, x + mw / 2, my1 - wall, edge + wall / 2);
          kit.box(S.concrete, end - wall / 2, my0 + wall, z - md / 2 + wall, end + wall / 2, my1 - wall, z + md / 2 - wall);
        }
      });
      for (const side of [-1, 1]) {
        members.push({ id, type: "wall", axis: "x", at: z + side * (md / 2 - wall / 2), from: x - mw / 2, to: x + mw / 2, y0: my0, y1: my1, thick: wall });
        members.push({ id, type: "wall", axis: "z", at: x + side * (mw / 2 - wall / 2), from: z - md / 2, to: z + md / 2, y0: my0, y1: my1, thick: wall });
      }
      part({ layer: "ground", kind: "Manhole neck", name: `MH-${n + 1}`, drawn: false }, () => {
        kit.tube(S.concreteDark, [x, my1, z], [x, -0.02, z], 0.45, 20, 0.45, false);
        for (let i = 0; i < 6; i++) kit.bar(S.steel, [x - 0.2, my0 + 0.45 + i * 0.32, z - 0.72], [x + 0.2, my0 + 0.45 + i * 0.32, z - 0.72], 0.025);
      });
      // The cables leave their ducts and cross the manhole on racks.
      part({ layer: "services", kind: "Power cables", name: "On racks" }, () => {
        for (const [dy, dz] of ducts) kit.tube(S.black, [x - mw / 2, dy, dz], [x + mw / 2, dy, dz], 0.045, 8);
        for (const dx of [-0.8, 0.8]) kit.bar(S.steel, [x + dx, y - 0.24, z - 0.75], [x + dx, y - 0.24, z + 0.4], 0.04);
      });
    });
  }

  // ---- Floors ----
  function floor(y, level) {
    const plate = plateOf(level), w = WALL;
    // On the ground only the lift pit is open; above it the core walls run through the floor.
    const pit = { x0: LIFT.x0 + w, x1: LIFT.x1 - w, z0: LIFT.z0 + w, z1: LIFT.z1 - w };
    const holes = level === 0 ? [pit] : [{ ...STAIR, x1: STAIR.x1 + w }, LIFT, ATRIUM, ...(level < ROOF ? [SHAFT] : [])];
    const rects = cutOut(plate, holes);
    const id = part({ layer: "slab", kind: level === 0 ? "Ground slab" : level === ROOF ? "Roof slab" : "Floor slab", name: `S${level + 1}`, storey: level }, () => {
      for (const r of rects) kit.box(S.concrete, r.x0, y - SLAB, r.z0, r.x1, y, r.z1);
    });
    members.push({ id, type: "slab", level, rects, y0: y - SLAB, y1: y });

    const beam = (a, b, name, { type = "beam", back } = {}) => {
      const size = type === "cantilever" ? CANTILEVER : BEAM;
      const top = y - SLAB, foot = y - size.h;
      const bid = part({ layer: "frame", kind: type === "beam" ? "Beam" : "Cantilever beam", name: `${name}-L${level + 1}`, storey: level }, () => {
        if (a[1] === b[1]) kit.box(S.concrete, a[0], foot, a[1] - size.b / 2, b[0], top, a[1] + size.b / 2);
        else kit.box(S.concrete, a[0] - size.b / 2, foot, a[1], a[0] + size.b / 2, top, b[1]);
      });
      members.push({ id: bid, type, level, name, from: a, to: b, y0: foot, y1: y, b: size.b, back });
    };
    const c = COLUMN / 2, [x1, x2, x3] = GRID_X.slice(1), [z1, z2, z3] = GRID_Z;
    beam([LIFT.x1, z1], [x2 - c, z1], "B1B");
    beam([x2 + c, z1], [x3 - c, z1], "B1C");
    beam([STAIR.x1 + w, z2], [x1 - c, z2], "B2A");
    beam([x1 + c, z2], [x2 - c, z2], "B2B");
    beam([x2 + c, z2], [x3 - c, z2], "B2C");
    for (let i = 0; i < 3; i++) beam([GRID_X[i] + c, z3], [GRID_X[i + 1] - c, z3], `B3${LETTERS[i]}`);
    beam([GRID_X[0], STAIR.z1], [GRID_X[0], z3 - c], "GA2");
    beam([x1, LIFT.z1], [x1, z2 - c], "GB1");
    beam([x1, z2 + c], [x1, z3 - c], "GB2");
    for (const [x, letter] of [[x2, "C"], [x3, "D"]]) {
      beam([x, z1 + c], [x, z2 - c], `G${letter}1`);
      beam([x, z2 + c], [x, z3 - c], `G${letter}2`);
    }
    if (level > 0) beam([x1 + BEAM.b / 2, ATRIUM.z1 + 0.15], [x2 - BEAM.b / 2, ATRIUM.z1 + 0.15], "T1"); // trims the atrium
    if (level >= BOX.from && level <= BOX.to) { // the box hangs on cantilevers, tied round its edge
      const edge = { x: plate.x1 - BEAM.b / 2, z: plate.z1 - BEAM.b / 2 };
      GRID_X.forEach((x, i) => beam([x, z3 + c], [x, edge.z - BEAM.b / 2], `K${LETTERS[i]}`, { type: "cantilever", back: 1.8 }));
      GRID_Z.forEach((z, j) => beam([x3 + c, z], [edge.x - BEAM.b / 2, z], `K${j + 1}`, { type: "cantilever", back: 1.8 }));
      beam([plate.x0, edge.z], [plate.x1, edge.z], "E1");
      beam([edge.x, plate.z0], [edge.x, edge.z - BEAM.b / 2], "E2");
    }
  }

  function columnsOf(level) {
    const y0 = LEVELS[level], top = LEVELS[level + 1] - SLAB;
    for (const { x, z, mark } of COLUMNS) {
      const id = part({ layer: "frame", kind: "Column", name: `${mark}-L${level + 1}`, storey: level }, () =>
        kit.block(S.concrete, x, y0, z, COLUMN, top - y0, COLUMN));
      members.push({ id, type: level < 3 ? "columnLow" : "columnHigh", level, mark, x, z, y0, y1: LEVELS[level + 1], b: COLUMN });
    }
  }

  // Pairs of raking columns under the box: each head stands under a cantilever, and the pushes at the
  // two feet cancel out in one pile cap. The box's edge beam and slab tie the heads together.
  function rakingColumns() {
    STRUT_FEET.forEach(({ x, z, reach }, n) => [-1, 1].forEach((side, k) => {
      const a = [x + side * 0.25, CAP.top, z], b = [x + side * reach, LEVELS[BOX.from] - CANTILEVER.h, z];
      const id = kit.part({ layer: "frame", kind: "Raking column", name: `RC-${n * 2 + k + 1}`, storey: 0 }, () => {
        kit.tube(S.concrete, a, b, STRUT / 2, 24);
      });
      members.push({ id, type: "strut", a, b, r: STRUT / 2 });
    }));
  }

  // ---- Core: stair and lift, one pour per storey, up past the roof ----
  function core() {
    const w = WALL;
    const foots = [MAT.top, ...LEVELS, TOWER_TOP];
    for (let s = -1; s <= ROOF; s++) {
      const y0 = foots[s + 1], y1 = s === -1 ? LEVELS[0] - SLAB : foots[s + 2];
      const liftTop = s === ROOF ? y0 + 1.6 : y1;
      const open = s >= 0;
      // Slots to the outside air for the stair: 1.4 m² or more on every floor.
      const slot = open && s < ROOF ? [[-3.1, -2.5, 0.6, y1 - y0 - 0.5]] : [];
      const walls = [
        { name: "W1", axis: "z", at: STAIR.x0 + w / 2, from: STAIR.z0, to: STAIR.z1, openings: slot },
        { name: "W2", axis: "z", at: STAIR.x1 + w / 2, from: STAIR.z0 + w, to: STAIR.z1 - w, openings: open ? [[STAIR_DOOR.z0, STAIR_DOOR.z1, 0, STAIR_DOOR.h]] : [] },
        { name: "W3", axis: "x", at: STAIR.z0 + w / 2, from: STAIR.x0 + w, to: STAIR.x1 + w, openings: [] },
        { name: "W4", axis: "x", at: STAIR.z1 - w / 2, from: STAIR.x0 + w, to: STAIR.x1 + w, openings: [] },
        { name: "W5", axis: "z", at: LIFT.x1 - w / 2, from: LIFT.z0, to: LIFT.z1, openings: [], y1: liftTop },
        { name: "W6", axis: "x", at: LIFT.z0 + w / 2, from: LIFT.x0 + w, to: LIFT.x1 - w, openings: [], y1: liftTop },
        { name: "W7", axis: "x", at: LIFT.z1 - w / 2, from: LIFT.x0 + w, to: LIFT.x1 - w, openings: open && s < ROOF ? [[-3.85, -2.95, 0, 2.2]] : [], y1: liftTop },
      ];
      for (const wall of walls) {
        const spec = { ...wall, y0, y1: wall.y1 ?? y1, thick: w };
        const id = part({ layer: open ? "core" : "ground", kind: "Core wall", name: `${wall.name}-${open ? `L${s + 1}` : "B"}`, storey: Math.max(s, 0) }, () =>
          wallWithOpenings(kit, S.board, spec, wall.openings));
        members.push({ id, type: "wall", core: true, ...spec, y0: open ? y0 : y0 - 1.1 }); // starters reach the foot of the mat
      }
      if (open && s < ROOF) stairs(s);
    }
    part({ layer: "core", kind: "Core roof", name: "S8", storey: ROOF }, () => {
      kit.box(S.concrete, STAIR.x0 - 0.1, TOWER_TOP, STAIR.z0 - 0.1, STAIR.x1 + w + 0.1, TOWER_TOP + 0.2, STAIR.z1 + 0.1);
      kit.box(S.concrete, LIFT.x0 + w, LEVELS[ROOF] + 1.6, LIFT.z0, LIFT.x1, LEVELS[ROOF] + 1.8, LIFT.z1);
    });
  }

  // Two flights and a half landing. The last riser of each flight is the landing itself.
  function stairs(s) {
    const y0 = LEVELS[s], y1 = LEVELS[s + 1], half = (y1 - y0) / 2;
    const n = risersIn(s), riser = half / n, { tread, gap, waist, landing } = STAIR;
    const inner = { x0: STAIR.x0 + WALL, x1: STAIR.x1, z0: STAIR.z0 + WALL, z1: STAIR.z1 - WALL };
    const mid = (inner.x0 + inner.x1) / 2, start = inner.z1 - landing, far = start - (n - 1) * tread;
    const lower = { x0: mid + gap / 2, x1: inner.x1 }, upper = { x0: inner.x0, x1: mid - gap / 2 };
    const rise = (n - 1) * riser, slope = Math.hypot(rise, (n - 1) * tread);
    const id = part({ layer: "core", kind: "Stair flight", name: `ST-${s + 1}`, storey: s, drawn: false }, () => {
      for (const [side, foot, from, dir] of [[lower, y0, start, -1], [upper, y0 + half, far, 1]]) {
        const cx = (side.x0 + side.x1) / 2, drop = (waist / 2) * (slope / ((n - 1) * tread));
        kit.bar(S.concrete, [cx, foot - drop, from], [cx, foot + rise - drop, from + dir * (n - 1) * tread], side.x1 - side.x0, waist);
        for (let i = 0; i < n - 1; i++) {
          const z = from + dir * i * tread;
          kit.box(S.concrete, side.x0, foot + i * riser - 0.04, z, side.x1, foot + (i + 1) * riser, z + dir * tread);
          kit.box(S.charcoal, side.x0, foot + (i + 1) * riser, z, side.x1, foot + (i + 1) * riser + 0.004, z + dir * 0.05); // non-slip nosing
        }
      }
      kit.box(S.concrete, inner.x0, y0 + half - 0.18, inner.z0, inner.x1, y0 + half, far);
      kit.box(S.concrete, inner.x0, y1 - 0.18, start, inner.x1, y1, inner.z1);
      for (const [x, low, from, to] of [[mid + 0.03, y0, start, far], [mid - 0.03, y0 + half, far, start]]) {
        kit.bar(S.rail, [x, low + 1, from], [x, low + rise + 1, to], 0.045);
        kit.bar(S.rail, [x, low + 0.55, from], [x, low + rise + 0.55, to], 0.02);
        for (let i = 0; i <= 4; i++) {
          const y = low + (rise * i) / 4, z = from + ((to - from) * i) / 4;
          kit.bar(S.rail, [x, y, z], [x, y + 1, z], 0.025);
        }
      }
    });
    // Waist, half-block steps and both landings; the boxes above overlap.
    const width = lower.x1 - lower.x0;
    kit.elements[id].volume = 2 * width * (slope * waist + ((n - 1) * tread * riser) / 2)
      + (inner.x1 - inner.x0) * 0.18 * (far - inner.z0 + landing);
    members.push({ id, type: "flight", ...lower, a: [y0, start], b: [y0 + rise, far] });
    members.push({ id, type: "flight", ...upper, a: [y0 + half, far], b: [y0 + half + rise, start] });
  }
}
