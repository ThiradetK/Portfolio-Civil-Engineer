// The ground around the building: paving, street, lawn, trees, lamps, and the ramp to the door.
import { CULVERT, DUCT_BANK, LAMPS, LEVELS, ROAD, SITE, STREET } from "./plan.js";
import { cutOut } from "./kit.js";
import { GROUND_TANK } from "./services.js";
import { S } from "./skins.js";

const random = (seed) => { // same garden on every visit
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
};
export const TREES = [
  [-15.5, 7.6, 6.4], [-12.2, 3.2, 5.6], [-16.4, -2.8, 6.8], [-12.6, -8.6, 6], [-6.4, -10.8, 5.2], [16.6, 2.6, 6.2], [16.2, -5.2, 5.8],
  [-10.6, 10.55, 4.6], [-3.8, 10.55, 4.4], [4, 10.55, 4.6], [13.4, 10.55, 4.4], [-13, 19.3, 5], [-4.6, 19.3, 4.6], [4.4, 19.3, 5], [12.8, 19.3, 4.8],
];
export const RAMP = { x0: 1.55, x1: 2.95, run: 1.8 }; // 1:12 up to the ground floor

export function buildSite(kit) {
  const part = (kind, name, draw, more) => kit.part({ layer: "site", kind, name, ...more }, draw);
  const depth = 0.3; // how thick the ground looks where the model is cut off
  const manholes = DUCT_BANK.manholes.map((x) => ({ x0: x - 0.42, x1: x + 0.42, z0: DUCT_BANK.z - 0.42, z1: DUCT_BANK.z + 0.42 }));

  part("Lawn", "Garden", () => {
    const paved = [
      { x0: -9.6, x1: 10, z0: 1, z1: STREET.z0 }, { x0: -8.05, x1: 8.05, z0: -6.05, z1: 1 }, { x0: 2.6, x1: 9, z0: -8.5, z1: -6.05 },
      { x0: 9, x1: 14.2, z0: -7, z1: -1.4 }, { x0: 14.2, x1: 16.6, z0: 6.5, z1: 8.4 }, { x0: 8.05, x1: 10, z0: -7, z1: 1 },
    ];
    for (const r of cutOut({ ...SITE, z1: STREET.z0 }, paved)) kit.box(S.grass, r.x0, -depth, r.z0, r.x1, 0.02, r.z1);
  });
  part("Paving", "Forecourt", () => {
    for (const [x0, x1, z0, z1] of [[-9.6, 10, 6, STREET.z0], [-9.6, -8, 1, 6], [8, 10, -7, 6], [2.6, 9, -8.5, -6.05], [9.99, 14.2, -7, -1.4]]) kit.box(S.paving, x0, -depth, z0, x1, 0, z1);
  });
  part("Pavement", "Street, both sides", () => {
    for (const r of cutOut({ x0: SITE.x0, x1: SITE.x1, z0: STREET.z0, z1: ROAD.z0 - 0.15 }, manholes)) kit.box(S.paving, r.x0, -depth, r.z0, r.x1, 0, r.z1);
    kit.box(S.paving, SITE.x0, -depth, ROAD.z1 + 0.15, SITE.x1, 0, SITE.z1);
    for (const z of [ROAD.z0 - 0.075, ROAD.z1 + 0.075]) kit.box(S.kerb, SITE.x0, -depth, z - 0.075, SITE.x1, 0.01, z + 0.075);
  });
  part("Manhole cover", "Cast iron", () => {
    for (const x of DUCT_BANK.manholes) {
      kit.box(S.concreteDark, x - 0.42, -0.08, DUCT_BANK.z - 0.42, x + 0.42, 0.004, DUCT_BANK.z + 0.42);
      kit.tube(S.charcoal, [x, 0, DUCT_BANK.z], [x, 0.018, DUCT_BANK.z], 0.36, 28);
      for (let i = -2; i <= 2; i++) kit.block(S.steel, x, 0.016, DUCT_BANK.z + i * 0.11, 0.42, 0.006, 0.03);
    }
  });
  part("Road", "Two lanes", () => {
    kit.box(S.asphalt, SITE.x0, -depth, ROAD.z0, SITE.x1, -0.12, ROAD.z1);
    const top = -0.118;
    for (let x = SITE.x0 + 1; x < SITE.x1 - 1.5; x += 3) kit.box(S.paint, x, top - 0.01, 14.95, x + 1.5, top + 0.002, 15.05);
    for (const z of [ROAD.z0 + 0.2, ROAD.z1 - 0.2]) kit.box(S.paint, SITE.x0, top - 0.01, z - 0.05, SITE.x1, top + 0.002, z + 0.05);
    for (let i = 0; i < 9; i++) kit.box(S.paint, -2.2, top - 0.01, ROAD.z0 + 0.45 + i * 0.72, 1.4, top + 0.002, ROAD.z0 + 0.85 + i * 0.72); // crossing
    for (const x of [-14, 14]) for (const z of [ROAD.z0 + 0.1, ROAD.z1 - 0.1]) kit.box(S.charcoal, x - 0.3, top - 0.01, z - 0.1, x + 0.3, top + 0.004, z + 0.1); // gullies
  });
  part("Storm drain", "Gullies to culvert", () => {
    for (const x of [-14, 14]) for (const [z, side] of [[ROAD.z0 + 0.1, 1], [ROAD.z1 - 0.1, -1]]) {
      kit.tube(S.grey, [x, -0.14, z], [x, -1.35, z], 0.12, 12);
      kit.tube(S.grey, [x, -1.3, z], [x, -1.4, CULVERT.z - side * (CULVERT.w / 2 - 0.1)], 0.1, 12);
    }
  }, { layer: "plumbing", below: true });

  // The door is 150 mm above the paving: one step, and a 1:12 ramp with a rail beside it.
  part("Entrance step and ramp", "1:12", () => {
    const y = LEVELS[0], z = 6, { x0, x1, run } = RAMP;
    kit.box(S.terrazzo, -2.4, 0, z, x1, y, z + 1.5);
    kit.box(S.gold, -2.4, y - 0.02, z + 1.5, x0, y + 0.002, z + 1.53);
    const top = z + 1.5, foot = top + run;
    kit.sheet(S.concrete, [[x0, 0.002, foot], [x1, 0.002, foot], [x1, y, top], [x0, y, top]]);
    for (const [x, flip] of [[x0, true], [x1, false]]) {
      const c = [[x, 0, top], [x, 0, foot], [x, 0.002, foot], [x, y, top]];
      kit.sheet(S.concreteDark, flip ? c : [c[1], c[0], c[3], c[2]]);
      const edge = x + (flip ? 0.03 : -0.03);
      for (const h of [0.45, 0.9]) kit.bar(S.rail, [edge, y + h, top], [edge, h, foot], h > 0.5 ? 0.045 : 0.025);
      for (let i = 0; i <= 2; i++) kit.bar(S.rail, [edge, y * (1 - i / 2), top + (run * i) / 2], [edge, y * (1 - i / 2) + 0.9, top + (run * i) / 2], 0.035);
    }
  });

  part("Street lamps", "LED, 5 m", () => {
    for (const [x, z] of LAMPS) {
      const dir = z > 0 ? 1 : 0, h = 5;
      kit.tube(S.concrete, [x, 0, z], [x, 0.18, z], 0.2, 14);
      kit.tube(S.rail, [x, 0.18, z], [x, h, z], 0.06, 10, 0.045);
      kit.bar(S.rail, [x, h, z], [x, h + 0.08, z + (dir ? 1.3 : 0.9)], 0.06, 0.05);
      kit.box(S.rail, x - 0.13, h + 0.05, z + 0.6, x + 0.13, h + 0.12, z + (dir ? 1.45 : 1.1));
      kit.box(S.lamp, x - 0.1, h + 0.035, z + 0.65, x + 0.1, h + 0.05, z + (dir ? 1.4 : 1.05));
    }
  });
  part("Site furniture", "Benches, bins and cycle stands", () => {
    for (const [x, z, turn] of [[-7.2, 8.4, 0], [7.2, 8.4, 0], [-9.2, 3.6, Math.PI / 2]]) kit.at(x, 0, z, turn, () => {
      for (const dx of [-0.75, 0.75]) kit.block(S.concrete, dx, 0, 0, 0.18, 0.4, 0.45);
      for (let i = 0; i < 4; i++) kit.block(S.timber, 0, 0.4, -0.18 + i * 0.12, 1.9, 0.05, 0.1);
    });
    for (let i = 0; i < 4; i++) {
      const x = 8.6, z = 2.2 + i * 0.8;
      kit.tube(S.steel, [x, 0, z], [x, 0.75, z], 0.024, 8);
      kit.tube(S.steel, [x + 0.7, 0, z], [x + 0.7, 0.75, z], 0.024, 8);
      kit.tube(S.steel, [x, 0.75, z], [x + 0.7, 0.75, z], 0.024, 8);
    }
    for (const x of [-9.1, 9.4]) kit.tube(S.rail, [x, 0, 9.3], [x, 0.85, 9.3], 0.2, 16);
    for (let i = 0; i < 6; i++) { // bollards keep cars off the forecourt
      const x = -9 + i * 3.6;
      kit.tube(S.rail, [x, 0, 9.85], [x, 0.85, 9.85], 0.07, 12);
      kit.tube(S.lamp, [x, 0.72, 9.85], [x, 0.78, 9.85], 0.074, 12);
    }
  });
  part("Fence", "Back boundary", () => {
    const wall = (x0, z0, x1, z1) => {
      kit.box(S.concreteDark, Math.min(x0, x1) - 0.07, 0, Math.min(z0, z1) - 0.07, Math.max(x0, x1) + 0.07, 1.6, Math.max(z0, z1) + 0.07);
      kit.box(S.charcoal, Math.min(x0, x1) - 0.1, 1.6, Math.min(z0, z1) - 0.1, Math.max(x0, x1) + 0.1, 1.66, Math.max(z0, z1) + 0.1);
    };
    wall(SITE.x0 + 0.2, SITE.z0 + 0.2, SITE.x1 - 0.2, SITE.z0 + 0.2);
    wall(SITE.x0 + 0.2, SITE.z0 + 0.2, SITE.x0 + 0.2, 4);
    wall(SITE.x1 - 0.2, SITE.z0 + 0.2, SITE.x1 - 0.2, 4);
  });

  TREES.forEach(([x, z, h], i) => part("Tree", `T-${i + 1}`, () => tree(kit, x, z, h, i * 97 + 11)));
  part("Planting", "Shrubs", () => {
    const next = random(77);
    const row = (x0, z0, x1, z1, n) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, r = 0.24 + next() * 0.16, x = x0 + (x1 - x0) * t + (next() - 0.5) * 0.15, z = z0 + (z1 - z0) * t + (next() - 0.5) * 0.15;
        kit.loft(i % 3 ? S.leafDark : S.leaf, [[0, r * 0.5, r * 0.5], [r * 0.5, r, r], [r * 1.2, r * 0.9, r * 0.9], [r * 1.8, r * 0.3, r * 0.3], [r * 1.9, 0.02, 0.02]].map(([y, a, b]) => [y, a, b, x, z]), { sides: 9 });
      }
    };
    row(-10, 1.4, -10, 9.4, 18);
    row(10.4, -0.8, 10.4, 9.2, 22);
    row(GROUND_TANK.x0 - 0.4, -7.4, GROUND_TANK.x1 + 0.6, -7.4, 8);
    row(-8.5, -6.6, -2.4, -6.6, 14);
  });
}

// Trunk, a few limbs and a crown of leaf clusters.
function tree(kit, x, z, h, seed) {
  const next = random(seed), crown = h * 0.36, middle = h * 0.68;
  kit.tube(S.bark, [x, -0.05, z], [x, h * 0.55, z], 0.1 + h * 0.008, 9, 0.07);
  const clusters = Math.round(26 + h * 3);
  for (let i = 0; i < clusters; i++) {
    // Spread the clusters evenly over a flattened ball.
    const v = 1 - (2 * (i + 0.5)) / clusters, turn = i * 2.39996, flat = Math.sqrt(1 - v * v), k = 0.72 + next() * 0.3;
    const at = [x + Math.cos(turn) * flat * crown * k, middle + v * crown * 0.78 * k, z + Math.sin(turn) * flat * crown * k];
    if (i % 5 === 0) kit.bar(S.bark, [x, h * (0.34 + next() * 0.18), z], at, 0.035);
    const r = crown * (0.3 + next() * 0.16);
    for (let q = 0; q < 6; q++) { // crossed leaf cards; the shader cuts leaves out of them
      const a = next() * Math.PI * 2, b = (next() - 0.5) * 2.2;
      const side = [Math.cos(a), 0, Math.sin(a)], up = [-Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)];
      const o = [next() - 0.5, next() - 0.5, next() - 0.5].map((n) => n * r);
      const corner = (s, t) => at.map((c, n) => c + o[n] + side[n] * s * r + up[n] * t * r);
      kit.sheet(q % 2 ? S.leaf : S.leafDark, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]);
    }
  }
}

