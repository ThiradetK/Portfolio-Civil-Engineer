// What is inside: partitions, doors, washrooms and the furniture of each storey.
import { ATRIUM, BOX, GUARD, LEVELS, LIFT, ROOF, SHAFT, SLAB, STAIR, STAIR_DOOR, WALL, roomOf } from "./plan.js";
import { SCREEN, furnish } from "./furnish.js";
import { wallWithOpenings } from "./structure.js";
import { S } from "./skins.js";

// Fittings on every storey; ministerial regulation no. 63 sets the least number per 300 m² of office.
export const FIXTURES = { men: { toilets: 1, urinals: 2, basins: 1 }, women: { toilets: 3, basins: 2 } };
// The washrooms stand between the lift and the pipe shaft.
export const WASH = {
  x0: LIFT.x1, x1: SHAFT.x1, z0: -5.6, z1: -2.1, split: 0.77, stall: { w: 0.92, front: -4.1 }, ceiling: 2.6,
  women: [-0.25, 0.65], men: [0.95, 1.8], // doors
};
const PARTITION = 0.08;
export const EAST_WALL = 4.5; // the passage to the escape stair runs between the shaft and this wall
export const LOBBY_ROOMS = -3.6; // storey 1: accessible toilet behind this line, switch room in front

export function buildInterior(kit) {
  const f = furnish(kit);
  const { at, box, block } = kit;
  const quarter = Math.PI / 2;

  for (let s = 0; s < ROOF; s++) {
    const y = LEVELS[s], top = LEVELS[s + 1] - SLAB, room = roomOf(s);
    const part = (kind, name, draw, more) => kit.part({ layer: "interior", kind, name, storey: s, ...more }, () => at(0, y, 0, 0, draw));
    const wall = (name, axis, line, from, to, openings = [], skin = S.plaster) => part("Partition", name, () =>
      wallWithOpenings(kit, skin, { axis, at: line, from, to, y0: 0, y1: top - y, thick: PARTITION }, openings));
    const lamps = (name, spots, length = 1.5, height = 2.62) => part("Lighting", name, () => {
      for (const [x, z, turn = 0] of spots) at(x, height, z, turn, () => f.pendant(length, top - y - height));
    });
    shell({ s, y, top, room, part, wall });
    washrooms({ s, part, wall });
    FITOUT[s]({ kit, f, island: deskIsland, s, y, room, part, wall, lamps });
  }
  terrace();

  // Floor finishes, lift and stair doors, and the balustrade round the atrium.
  function shell({ s, y, top, room, part, wall }) {
    part("Floor finish", s === 0 ? "Terrazzo" : "Carpet and timber", () => {
      const t = 0.008, skin = s === 0 ? S.terrazzo : [S.carpet, S.carpet, S.terrazzo, S.carpetWarm, S.carpet, S.timber][s];
      const west = LIFT.x0 + WALL, hall = s === 0 ? S.terrazzo : S.tileDark;
      box(hall, west, 0, LIFT.z1, WASH.x0, t, 0.4);
      box(hall, WASH.x0, 0, WASH.z1, room.x1, t, 0.4);
      box(hall, WASH.x1, 0, room.z0, room.x1, t, WASH.z1);
      box(skin, room.x0, 0, STAIR.z1, ATRIUM.x0, t, room.z1);
      if (s === 0) box(skin, ATRIUM.x0, 0, 0.4, ATRIUM.x1, t, room.z1);
      else box(skin, ATRIUM.x0, 0, ATRIUM.z1, ATRIUM.x1, t, room.z1);
      box(skin, ATRIUM.x1, 0, 0.4, room.x1, t, room.z1);
      box(skin, west, 0, 0.4, ATRIUM.x0, t, STAIR.z1);
    });
    part("Lift door", `LD-${s + 1}`, () => {
      const [a, b] = [-3.85, -2.95], z = LIFT.z1;
      for (const [x0, x1] of [[a, (a + b) / 2 - 0.002], [(a + b) / 2 + 0.002, b]]) box(S.steel, x0, 0, z - 0.12, x1, 2.2, z - 0.08);
      for (const x of [a - 0.05, b]) box(S.charcoal, x, 0, z, x + 0.05, 2.25, z + 0.03);
      box(S.charcoal, a - 0.05, 2.2, z, b + 0.05, 2.27, z + 0.03);
      block(S.charcoal, b + 0.25, 0.95, z + 0.01, 0.1, 0.24, 0.02);
      block(S.lamp, b + 0.25, 1.09, z + 0.022, 0.03, 0.03, 0.01);
      box(S.black, (a + b) / 2 - 0.16, 2.34, z, (a + b) / 2 + 0.16, 2.46, z + 0.02);
      box(S.lamp, (a + b) / 2 - 0.04, 2.37, z + 0.02, (a + b) / 2 + 0.04, 2.43, z + 0.024);
    });
    part("Fire door", `Stair, storey ${s + 1}`, () => {
      const { z0, z1, h } = STAIR_DOOR, x = STAIR.x1 + WALL;
      for (const z of [z0, z1 - 0.05]) box(S.charcoal, x - 0.1, 0, z, x + 0.02, h, z + 0.05);
      box(S.charcoal, x - 0.1, h - 0.05, z0, x + 0.02, h, z1);
      box(S.fireDoor, x - 0.07, 0.01, z0 + 0.05, x - 0.02, h - 0.05, z1 - 0.05);
      box(S.black, x - 0.075, 1.3, z0 + 0.3, x - 0.015, 1.8, z0 + 0.45);
      block(S.chrome, x + 0.02, 0.95, z1 - 0.15, 0.04, 0.16, 0.03);
      at(x + 0.05, h + 0.1, (z0 + z1) / 2, quarter, () => f.exitSign());
    }, { spec: "Self-closing, opens into the stair" });
    // Passage to the escape stair.
    wall(`P-${s + 1}a`, "x", WASH.z1, WASH.x0, WASH.x1 + PARTITION, [[...WASH.women, 0, 2.1], [...WASH.men, 0, 2.1]]);
    wall(`P-${s + 1}b`, "z", WASH.x1 + PARTITION / 2, room.z0, WASH.z1 - PARTITION / 2);
    if (s > 0) {
      wall(`P-${s + 1}c`, "z", EAST_WALL, room.z0, WASH.z1 + PARTITION / 2);
      wall(`P-${s + 1}d`, "x", WASH.z1, EAST_WALL + PARTITION / 2, room.x1, [[4.8, 5.75, 0, 2.1]]);
      wall(`P-${s + 1}r`, "x", -2.62, 6.76, 7.44); // cupboard round the electrical riser
      for (const x of [6.8, 7.4]) wall(`P-${s + 1}r`, "z", x, -2.58, WASH.z1 - PARTITION / 2);
    }
    part("Exit sign", `EX-${s + 1}`, () => at((WASH.x1 + EAST_WALL) / 2, 2.35, WASH.z1 + 0.1, 0, () => {
      f.exitSign();
      for (const x of [-0.14, 0.14]) kit.bar(S.chrome, [x, 0.14, 0], [x, top - y - 2.35, 0], 0.006);
    }));
    part("Fire hose cabinet", `FHC-${s + 1}`, () => at(-1.35, 0, WASH.z1 + PARTITION / 2, 0, () => f.hoseCabinet()));
    if (s === 0) return;
    part("Balustrade", "Glass, 1.1 m", () => {
      const e = 0.07, { x0, x1, z0, z1 } = ATRIUM;
      const c = [[x0 - e, z0 - e], [x1 + e, z0 - e], [x1 + e, z1 + e], [x0 - e, z1 + e]];
      c.forEach(([ax, az], i) => {
        const [bx, bz] = c[(i + 1) % 4];
        kit.sheet(S.clear, [[ax, 0.06, az], [bx, 0.06, bz], [bx, GUARD - 0.04, bz], [ax, GUARD - 0.04, az]]);
        kit.bar(S.timber, [ax, GUARD - 0.025, az], [bx, GUARD - 0.025, bz], 0.06, 0.05);
        kit.bar(S.charcoal, [ax, 0.05, az], [bx, 0.05, bz], 0.05, 0.1);
      });
    });
  }

  function washrooms({ s, part, wall }) {
    const { x0, x1, z0, z1, split, stall } = WASH, inner = z1 - PARTITION / 2;
    wall(`P-${s + 1}e`, "z", split, z0 - 0.2, inner);
    part("Washroom finishes", `WR-${s + 1}`, () => {
      box(S.tileDark, x0, 0, z0, x1, 0.012, inner);
      box(S.tile, x0, 0.012, z0 - 0.2, x1 - 0.62, 1.2, z0); // a ledge hides pipes and cisterns, under the windows
      box(S.tile, x0, 0.012, z0, x0 + 0.012, 2.6, inner);
      for (const side of [-1, 1]) box(S.tile, split + side * 0.04, 0.012, z0, split + side * 0.052, 2.6, inner);
      box(S.tile, x1 - 0.012, 0.012, stall.front, x1, 2.6, inner);
      box(S.tile, SHAFT.x0 - PARTITION, 0.012, stall.front - 0.04, x1, 2.6, stall.front + 0.04); // front of the shaft
      box(S.tile, SHAFT.x0 - PARTITION, 0.012, z0, SHAFT.x0 - PARTITION + 0.06, 2.6, stall.front);
      box(S.white, x0, WASH.ceiling, z0 - 0.2, SHAFT.x0 - PARTITION, WASH.ceiling + 0.02, inner);
      box(S.white, SHAFT.x0 - PARTITION, WASH.ceiling, stall.front, x1, WASH.ceiling + 0.02, inner);
      for (const [x, z] of [[-1.6, -3.1], [-0.6, -3.1], [0.2, -3.1], [1.3, -3], [1.9, -3], [-1.6, -4.8], [-0.7, -4.8], [0.2, -4.8], [1.3, -4.8]]) {
        kit.tube(S.lamp, [x, WASH.ceiling - 0.005, z], [x, WASH.ceiling, z], 0.07, 14);
      }
    });
    const cubicle = (x, open) => { // its left side is at x; front panels and a door left ajar
      const { w, front } = stall;
      box(S.timberDark, x, 0.12, front - 0.03, x + 0.1, 2.02, front);
      box(S.timberDark, x + w - 0.1, 0.12, front - 0.03, x + w, 2.02, front);
      at(x + 0.1, 0.12, front - 0.015, open, () => box(S.timberDark, 0, 0, -0.015, w - 0.2, 1.9, 0.015));
      for (const dx of [0.05, w - 0.05]) block(S.chrome, x + dx, 0, front - 0.015, 0.03, 0.12, 0.03);
    };
    const seat = (x) => at(x + stall.w / 2, 0.012, z0, 0, () => f.toilet());
    const plumbing = (kind, name, draw) => kit.part({ layer: "plumbing", kind, name, storey: s }, () => at(0, LEVELS[s], 0, 0, draw));

    part("Cubicles", `Storey ${s + 1}`, () => {
      for (let i = 0; i < FIXTURES.women.toilets; i++) {
        const x = x0 + 0.02 + i * (stall.w + 0.03);
        cubicle(x, [0.35, 0.05, 1.45][i]);
        if (i) box(S.timberDark, x - 0.03, 0.12, z0, x, 2.02, stall.front);
      }
      cubicle(split + 0.055, 0.6);
    });
    plumbing("Toilets", `Women, storey ${s + 1}`, () => {
      for (let i = 0; i < FIXTURES.women.toilets; i++) seat(x0 + 0.02 + i * (stall.w + 0.03));
    });
    plumbing("Toilet", `Men, storey ${s + 1}`, () => seat(split + 0.055));
    plumbing("Urinals", `Men, storey ${s + 1}`, () => {
      for (let i = 0; i < FIXTURES.men.urinals; i++) at(x1 - 0.012, 0.012, -3.6 + i * 0.8, -quarter, () => f.urinal());
      box(S.timberDark, x1 - 0.42, 0.5, -3.22, x1, 1.4, -3.19);
    });
    plumbing("Basins", `Women, storey ${s + 1}`, () => at(-1.15, 0.012, inner, Math.PI, () => f.basins(FIXTURES.women.basins, 1.5)));
    plumbing("Basin", `Men, storey ${s + 1}`, () => at(split + 0.052, 0.012, -3.45, quarter, () => f.basins(FIXTURES.men.basins, 0.75)));
  }

  function terrace() {
    const y = LEVELS[BOX.to] + 0.04;
    const part = (kind, name, draw) => kit.part({ layer: "interior", kind, name, storey: BOX.to }, () => at(0, y, 0, 0, draw));
    part("Planters", "Terrace", () => {
      for (const [x, z, w, d] of [[-6.6, 7.7, 2, 0.5], [0.2, 7.7, 2.6, 0.5], [9.25, 0.5, 0.5, 3], [9.25, -4, 0.5, 2.4]]) {
        block(S.charcoal, x, 0, z, w, 0.5, d);
        block(S.soilBed, x, 0.46, z, w - 0.08, 0.05, d - 0.08);
        const n = Math.round(Math.max(w, d) / 0.32);
        for (let i = 0; i < n; i++) {
          const t = ((i + 0.5) / n - 0.5) * (Math.max(w, d) - 0.2);
          kit.loft(i % 2 ? S.leaf : S.leafDark, [[0.48, 0.05, 0.05], [0.62, 0.17, 0.17], [0.78 + (i % 3) * 0.06, 0.14, 0.14], [0.92 + (i % 3) * 0.06, 0.02, 0.02]].map(([h, a, b]) => [h, a, b, x + (w > d ? t : 0), z + (w > d ? 0 : t)]), { sides: 9 });
        }
      }
    });
    part("Terrace seating", "Timber", () => {
      for (const x of [-3.6, 3, 6.4]) at(x, 0, 7, 0, () => f.table({ w: 1.4, d: 0.75, seats: 2, chair: S.fabricGold, top: S.timber }));
    });
  }

  // Desks in rows, back to back, facing each other across x.
  function deskIsland(x, z, count, options = {}) {
    for (let i = 0; i < count; i++) {
      const dx = (i - (count - 1) / 2) * 1.45;
      at(x + dx, 0, z + 0.01, 0, () => f.desk({ ...options, cell: (options.cells ?? [2, 4, 5, 3])[i % 4] }));
      at(x + dx, 0, z - 0.01, Math.PI, () => f.desk({ ...options, cell: (options.cells ?? [4, 3, 2, 5])[(i + 2) % 4] }));
    }
    const w = count * 1.45;
    box(S.fabricBlue, x - w / 2, 0.74, z - 0.012, x + w / 2, 1.12, z + 0.012);
  }
}

// ---- One layout per storey ----
const FITOUT = [
  // 1: lobby, switch room, accessible toilet
  ({ y, room, part, wall, lamps, kit, f }) => {
    const q = Math.PI / 2;
    part("Reception", "Desk and back wall", () => {
      kit.at(5.6, 0, 2.6, -q, () => f.reception(3));
      kit.box(S.timberDark, room.x1 - 0.12, 0, 0.6, room.x1 - 0.06, 2.9, 4.9);
      for (let i = 0; i < 22; i++) kit.box(S.timber, room.x1 - 0.16, 0, 0.65 + i * 0.195, room.x1 - 0.12, 2.9, 0.71 + i * 0.195);
    });
    part("Waiting area", "Sofas", () => {
      kit.at(-5.6, 0, 1.15, 0, () => f.sofa(2.4));
      kit.at(-7.6, 0, 3.4, q, () => f.sofa(2.4, S.fabric));
      kit.at(-5.7, 0, 3.4, 0, () => f.coffeeTable(1.2, 0.7));
      kit.at(-3.2, 0, 1.5, 0, () => f.plant(1.9));
      kit.at(-7.2, 0, 5.1, 0, () => f.plant(1.7));
      kit.at(3.2, 0, 5.2, 0, () => f.plant(1.9));
    });
    part("Scale model", "The building at 1:25", () => scaleModel(kit, 0.15, 2.5));
    // Back rooms.
    wall("P-1c", "z", EAST_WALL, room.z0, -1.5, [[-5, -4.05, 0, 2.1], [-3.1, -2.1, 0, 2.1]]);
    wall("P-1d", "x", LOBBY_ROOMS, EAST_WALL + 0.04, room.x1);
    wall("P-1f", "x", -1.5, EAST_WALL - 0.04, room.x1);
    wall("P-1g", "z", 6.85, room.z0, LOBBY_ROOMS - 0.04);
    part("Accessible toilet finishes", "Tiled", () => {
      kit.box(S.tileDark, EAST_WALL + 0.04, 0, room.z0, 6.81, 0.012, LOBBY_ROOMS - 0.04);
      kit.box(S.tile, EAST_WALL + 0.04, 0.012, room.z0, 6.81, 2.4, room.z0 + 0.2);
      kit.box(S.tile, 6.8, 0.012, room.z0 + 0.2, 6.81, 2.4, LOBBY_ROOMS - 0.04);
    });
    kit.part({ layer: "plumbing", kind: "Accessible toilet", name: "Grab rails, 1.5 m turning circle", storey: 0 }, () => kit.at(0, y, 0, 0, () => {
      kit.at(6.3, 0.012, room.z0 + 0.2, 0, () => {
        f.toilet();
        f.grabRails();
      });
      kit.at(5.35, 0.012, LOBBY_ROOMS - 0.04, Math.PI, () => f.basins(1, 0.7));
    }));
    kit.part({ layer: "services", kind: "Main switchboard", name: "MDB", storey: 0 }, () => kit.at(0, y, 0, 0, () => {
      kit.at(6.2, 0, LOBBY_ROOMS + 0.05, 0, () => f.switchboard(3));
    }));
    lamps("Lobby", [[-5.7, 2.6], [-5.7, 4.4], [4.6, 1.6], [4.6, 3.6], [6.6, 2.6, q], [-3.3, -1.9], [0.2, -0.9], [3.5, -3.8, q], [6.2, -2.4]], 1.6, 3.3);
  },
  // 2: open office
  ({ s, part, lamps, room, kit, f, island }) => {
    const q = Math.PI / 2;
    part("Workstations", "West", () => {
      island(-5.1, 2.5, 3);
      island(-5.1, 4.65, 2);
    });
    part("Workstations", "East", () => island(5.4, 2.6, 3, { cells: [0, 4, 2, 1] }));
    part("Storage", "Cabinets", () => {
      kit.at(room.x1 - 0.02, 0, -0.9, -q, () => f.cabinet(1.6));
      kit.at(3.5, 0, 4.5, 0, () => f.plant(1.6));
      kit.at(-2.6, 0, 1.6, 0, () => f.plant(1.4));
      kit.at(-3.6, 0, 1.1, 0, () => f.cabinet(1.2, 0.75, S.timberDark));
    });
    part("Pantry", `Storey ${s + 1}`, () => {
      kit.at(6.2, 0, room.z0, 0, () => f.pantry(2.8));
      kit.at(6.3, 0, -3.4, 0, () => f.table({ w: 1.3, d: 0.7, seats: 2, chair: S.fabricGold, top: S.timber }));
    });
    lamps("Office", [[-6, 2.5], [-4.2, 2.5], [-5.1, 4.6], [4.6, 2.6], [6.4, 2.6], [0.2, -0.9], [3.5, -3.8, q], [6.2, -4]]);
  },
  // 3: materials lab and server room
  ({ part, lamps, room, kit, f, island }) => {
    const q = Math.PI / 2;
    part("Glass wall", "Lab", () => {
      kit.at(-2.55, 0, 4.4, q, () => f.glassWall(3.3));
    });
    part("Materials lab", "Compression test", () => {
      kit.at(-6.8, 0, 1.05, 0, () => f.press());
      kit.at(-4.9, 0, 1.05, 0, () => f.curingTank(1.9));
      kit.at(-3.4, 0, 1.05, 0, () => f.cylinders(3, 5));
    });
    part("Materials lab", "Benches", () => {
      kit.at(-5.2, 0, 3.6, 0, () => {
        kit.box(S.terrazzo, -1.4, 0.86, -0.4, 1.4, 0.9, 0.4);
        kit.box(S.white, -1.3, 0.05, -0.32, 1.3, 0.86, 0.32);
        kit.at(-0.7, 0.9, -0.15, 0, () => f.cylinders(2, 3));
        for (let i = 0; i < 5; i++) kit.tube(S.steel, [0.3 + i * 0.16, 0.9, 0], [0.3 + i * 0.16, 1 + i * 0.03, 0], 0.07, 14); // sieves
        kit.at(1, 0.9, 0.05, Math.PI, () => f.screen(0.5, 0.3, 0.1, 0.02, SCREEN.curve));
      });
      kit.at(-7.6, 0, 3.6, q, () => f.shelves(1.8, 1.7));
    });
    part("Workstations", "East", () => island(5.4, 2.6, 3));
    part("Server room", "Racks", () => {
      for (let i = 0; i < 4; i++) kit.at(4.95 + i * 0.62, 0, -5.75, 0, () => f.rack());
    });
    part("Whiteboard", "East", () => {
      kit.at(room.x1 - 0.03, 0, 2.7, -q, () => f.whiteboard(2.2));
      kit.at(3.4, 0, 4.9, 0, () => f.plant(1.5));
    });
    lamps("Lab and office", [[-6, 2.4], [-4.2, 2.4], [-5.1, 4.4], [4.6, 2.6], [6.4, 2.6], [0.2, -0.9], [3.5, -3.8, q], [5.8, -3.6]]);
  },
  // 4: project control room, in the box
  ({ part, lamps, room, kit, f, island }) => {
    const q = Math.PI / 2;
    part("Project control room", "Schedule and cost wall", () => kit.at(room.x1 - 0.55, 0, 3.4, -q, () => f.videoWall(5, 2)));
    part("Project control room", "Desks", () => {
      for (const [x, n] of [[4.6, 3], [6.5, 3]]) for (let i = 0; i < n; i++) {
        kit.at(x, 0, 1.95 + i * 1.45, -q, () => f.desk({ twin: true, cell: [SCREEN.gantt, SCREEN.curve, SCREEN.sheet][i], w: 1.4 }));
      }
    });
    part("Glass wall", "Control room", () => {
      kit.at(2.95, 0, 0.95, 0, () => f.glassWall(6.3));
      kit.at(2.95, 0, 6.3, 0, () => f.glassWall(6.3));
      kit.at(2.95, 0, 4.4, q, () => f.glassWall(3.45));
    });
    part("Workstations", "West", () => {
      island(-5.1, 2.6, 3, { cells: [0, 4, 1, 4] });
      island(-5.1, 4.9, 3, { cells: [4, 0, 2, 1] });
    });
    part("Meeting room", "Eight seats", () => {
      kit.at(7, 0, -3.9, 0, () => f.table({ w: 2.8, seats: 3, heads: true }));
      kit.at(room.x1 - 0.12, 0, -3.9, -q, () => f.screen(1.6, 0.9, 1, 0.05, SCREEN.status));
    });
    part("Lounge", "Front of the box", () => {
      kit.at(-6.2, 0, 7.75, Math.PI, () => f.sofa(2.2));
      kit.at(-6.2, 0, 6.6, 0, () => f.coffeeTable());
      kit.at(-2.9, 0, 7.4, 0, () => f.plant(1.7));
      kit.at(0.2, 0, 7.2, 0, () => f.table({ w: 2.4, d: 1, seats: 3, chair: S.fabricBlue, top: S.timber }));
      kit.at(3.3, 0, 7.5, 0, () => f.plant(1.6));
      kit.at(6, 0, 7.75, Math.PI, () => f.sofa(2.2, S.fabric));
    });
    lamps("Control room", [[-6, 2.6], [-4.2, 2.6], [-6, 4.9], [-4.2, 4.9], [5, 2.6, q], [5, 4.6, q], [7, 2.6, q], [7, 4.6, q], [0.2, 7.2], [-6.2, 6.8], [6, 6.9], [0.2, -0.9], [3.5, -3.8, q], [6.4, -3.9], [8, -3.9]]);
  },
  // 5: design studio, in the box
  ({ part, lamps, room, kit, f, island }) => {
    const q = Math.PI / 2;
    const twin = { twin: true, cells: [5, 3, 2, 5], top: S.white };
    part("Design studio", "West", () => {
      island(-5.1, 2.6, 3, twin);
      island(-5.1, 5, 3, twin);
    });
    part("Design studio", "East", () => {
      island(5.6, 2.2, 3, twin);
      island(5.6, 4.6, 3, twin);
    });
    part("Plotter", "A0", () => {
      kit.at(3.6, 0, 6.9, q, () => f.plotter());
      kit.at(room.x1 - 0.02, 0, 3.4, -q, () => f.cabinet(2.4, 0.75, S.timberDark));
    });
    part("Review table", "Drawings and models", () => {
      kit.at(0.2, 0, 7, 0, () => {
        f.table({ w: 3, d: 1.2, seats: 3, chair: S.fabricGold, top: S.timber });
        for (const [x, z] of [[-0.9, 0], [0.1, 0.1]]) kit.block(S.white, x, 0.746, z, 0.84, 0.004, 0.594);
        kit.block(S.concrete, 1, 0.746, 0, 0.36, 0.2, 0.26);
        kit.block(S.gold, 1.05, 0.946, 0, 0.18, 0.12, 0.2);
      });
      kit.at(-6.2, 0, 7.7, Math.PI, () => f.shelves(2.4, 1.3));
    });
    part("Archive", "Drawing records", () => {
      for (const z of [-5.7, -4.6, -3.5]) kit.at(7.4, 0, z, 0, () => f.shelves(3.2, 2));
    });
    lamps("Studio", [[-6, 2.6], [-4.2, 2.6], [-6, 5], [-4.2, 5], [4.7, 2.2], [6.6, 2.2], [4.7, 4.6], [6.6, 4.6], [0.2, 7], [-6.2, 7], [7.5, 7], [0.2, -0.9], [3.5, -3.8, q], [7, -4]]);
  },
  // 6: boardroom and café, opening on to the terrace
  ({ s, part, lamps, room, kit, f }) => {
    const q = Math.PI / 2;
    part("Boardroom", "Twelve seats", () => {
      kit.at(5.3, 0, 2.5, 0, () => f.table({ w: 3.6, d: 1.3, seats: 5, chair: S.charcoal, heads: true }));
      kit.at(room.x1 - 0.05, 0, 2.5, -q, () => f.screen(2, 1.12, 0.95, 0.06, SCREEN.site));
    });
    part("Glass wall", "Boardroom", () => {
      kit.at(2.95, 0, 0.6, 0, () => f.glassWall(4.85));
      kit.at(2.95, 0, 4.4, q, () => f.glassWall(3.8));
    });
    part("Café", "West", () => {
      kit.at(-6.1, 0, 1.05, 0, () => f.pantry(3));
      for (const [x, z] of [[-6.4, 3.6], [-4, 3.4], [-5.2, 5]]) kit.at(x, 0, z, 0, () => f.table({ w: 0.9, d: 0.75, seats: 1, chair: S.fabricGold, top: S.timber }));
      kit.at(-2.9, 0, 5.2, 0, () => f.plant(1.7));
      kit.at(-7.3, 0, 5.3, 0, () => f.plant(1.9));
    });
    part("Pantry", `Storey ${s + 1}`, () => kit.at(6.2, 0, room.z0, 0, () => f.pantry(2.8)));
    lamps("Boardroom and café", [[4.6, 2.5], [6.2, 2.5], [-6, 2.4], [-4.2, 2.4], [-5.1, 4.6], [0.2, 5.3], [0.2, -0.9], [3.5, -3.8, q], [6.2, -4]]);
  },
];

// The building itself on a plinth in the lobby.
function scaleModel(kit, x, z) {
  const k = 1 / 25;
  kit.block(S.charcoal, x, 0, z, 1.1, 0.75, 0.95);
  kit.block(S.timber, x, 0.75, z, 1.14, 0.03, 0.99);
  kit.at(x - 0.02, 0.78, z - 0.04, 0, () => {
    const box = (skin, x0, y0, z0, x1, y1, z1) => kit.box(skin, x0 * k, y0 * k, z0 * k, x1 * k, y1 * k, z1 * k);
    LEVELS.forEach((y, level) => {
      const deep = level >= BOX.from && level <= BOX.to;
      box(S.white, -8, y - 0.5, -6, deep ? 9.8 : 8, y, deep ? 8.2 : 6);
    });
    box(S.clear, -7.8, 0.2, 1, 7.8, 22, 5.8);
    box(S.concrete, STAIR.x0, 0, STAIR.z0, LIFT.x1, 25.3, -3.8);
    box(S.concrete, STAIR.x0, 0, -3.8, STAIR.x1, 25.3, STAIR.z1);
    for (let i = 0; i < 28; i++) box(S.gold, -7.9 + i * 0.64, 11.8, 8.2, -7.7 + i * 0.64, 18, 8.5);
  });
}
