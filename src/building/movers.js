// Things that move about the site, each drawn once round its own origin: +z is the way it faces.
// Metal below zero means "take the instance's own colour" (a worker's vest, a car's paint).
import { createKit } from "./kit.js";
import { packMesh } from "./pack.js";
import { S, painted } from "./skins.js";

const own = (rough, metal) => painted(0xffffff, rough, -metal);
const make = (draw) => {
  const kit = createKit();
  draw(kit);
  return kit.meshes().map((mesh) => packMesh(mesh));
};
const LIFE = { layer: "life", kind: "", name: "" };

// Element 0 is the body; 1 and 2 are the legs, 3 and 4 the arms, which swing in the shader.
export const person = ({ helmet = true } = {}) => make((kit) => {
  const skin = painted(0xb98a68, 0.7), cloth = painted(0x2b3442, 0.9), boot = painted(0x1d1a17, 0.8), shirt = helmet ? own(0.8, 0.01) : own(0.9, 0.01);
  const round = { sides: 12, soft: 2.4 };
  kit.part(LIFE, () => {
    kit.loft(cloth, [[0.86, 0.15, 0.1], [0.96, 0.165, 0.11], [1.02, 0.155, 0.105]], round);
    kit.loft(shirt, [[1, 0.16, 0.11], [1.15, 0.155, 0.105], [1.32, 0.195, 0.12], [1.42, 0.19, 0.105], [1.47, 0.09, 0.07]], round);
    if (helmet) for (const y of [1.12, 1.27]) kit.loft(S.white, [[y, 0.176, 0.122], [y + 0.045, 0.186, 0.124]], round);
    kit.loft(skin, [[1.44, 0.055, 0.055], [1.52, 0.055, 0.055]], round);
    kit.loft(skin, [[1.49, 0.05, 0.06, 0, 0.01], [1.55, 0.077, 0.092, 0, 0.012], [1.64, 0.08, 0.098], [1.71, 0.062, 0.075], [1.735, 0.02, 0.02]], round);
    if (helmet) {
      kit.loft(painted(0xf2efe6, 0.35), [[1.645, 0.125, 0.155, 0, 0.015], [1.66, 0.13, 0.16, 0, 0.015], [1.665, 0.108, 0.125], [1.73, 0.098, 0.115], [1.785, 0.06, 0.07], [1.8, 0.015, 0.015]], round);
    } else kit.loft(painted(0x1c1613, 0.95), [[1.6, 0.084, 0.098, 0, -0.014], [1.69, 0.082, 0.095, 0, -0.008], [1.745, 0.045, 0.05]], round);
  });
  for (const side of [1, -1]) kit.part(LIFE, () => {
    const x = side * 0.085;
    kit.loft(cloth, [[0.1, 0.05, 0.056, x], [0.46, 0.062, 0.068, x], [0.92, 0.08, 0.09, x]], round);
    kit.loft(boot, [[0, 0.05, 0.13, x, 0.045], [0.05, 0.052, 0.135, x, 0.045], [0.1, 0.05, 0.075, x, 0.01], [0.17, 0.054, 0.062, x]], round);
  });
  for (const side of [1, -1]) kit.part(LIFE, () => {
    const x = side * 0.235;
    kit.loft(helmet ? painted(0x33507a, 0.9) : shirt, [[1.1, 0.04, 0.045, x, 0.01], [1.42, 0.052, 0.058, x - side * 0.02]], round);
    kit.loft(helmet ? painted(0x33507a, 0.9) : skin, [[0.88, 0.032, 0.036, x, 0.05], [1.1, 0.04, 0.045, x, 0.01]], round);
    kit.loft(skin, [[0.79, 0.022, 0.034, x, 0.06], [0.88, 0.032, 0.038, x, 0.05]], round);
  });
});

const wheel = (kit, x, z, r, w) => {
  kit.tube(painted(0x141414, 0.9), [x - w / 2, r, z], [x + w / 2, r, z], r, 20);
  for (const side of [-1, 1]) kit.tube(S.steel, [x + side * (w / 2 - 0.02), r, z], [x + side * (w / 2 + 0.005), r, z], r * 0.6, 14);
};

export const car = () => make((kit) => kit.part(LIFE, () => {
  const paint = own(0.3, 0.45);
  // Rings run from the tail to the nose: [z, half height, half width, y].
  const body = (skin, rings, soft) => kit.at(0, 0, 0, -Math.PI / 2, () => kit.loft(skin, rings.map(([z, h, w, y]) => [z, w, h, 0, y]), { lie: true, soft, sides: 22 }));
  body(paint, [[-2.2, 0.16, 0.7, 0.62], [-2.12, 0.27, 0.82, 0.62], [-1.5, 0.31, 0.88, 0.62], [0.9, 0.3, 0.89, 0.6], [1.9, 0.24, 0.84, 0.56], [2.12, 0.17, 0.74, 0.52], [2.2, 0.09, 0.6, 0.5]], 4);
  body(painted(0x10161b, 0.08, 0.3), [[-1.85, 0.05, 0.6, 0.9], [-1.2, 0.24, 0.7, 1.08], [-0.2, 0.29, 0.72, 1.14], [0.45, 0.24, 0.7, 1.08], [1.15, 0.04, 0.66, 0.86]], 4);
  body(paint, [[-1.2, 0.03, 0.6, 1.36], [-0.9, 0.05, 0.63, 1.38], [0.05, 0.05, 0.63, 1.4], [0.35, 0.03, 0.6, 1.36]], 5);
  for (const x of [-0.8, 0.8]) for (const z of [-1.35, 1.35]) wheel(kit, x, z, 0.33, 0.22);
  for (const x of [-0.58, 0.58]) {
    kit.block(S.lamp, x, 0.56, 2.12, 0.3, 0.09, 0.1);
    kit.block(painted(0xc4231b, 0.3), x, 0.68, -2.14, 0.32, 0.09, 0.08);
  }
}));

// A transit mixer: cab, chassis, drum. The drum is a separate mover so it can turn.
export const mixer = () => make((kit) => kit.part(LIFE, () => {
  const paint = own(0.4, 0.2), dark = painted(0x202326, 0.6, 0.4);
  kit.box(dark, -0.45, 0.75, -4.1, 0.45, 1, 3.4);
  kit.loft(paint, [[0.65, 1.2, 0.85, 0, 3.05], [0.8, 1.25, 0.95, 0, 3.05], [1.7, 1.25, 0.95, 0, 3.05], [2.75, 1.18, 0.8, 0, 2.95], [2.9, 1.05, 0.65, 0, 2.9]], { soft: 7, sides: 24 });
  kit.box(painted(0x10161b, 0.08, 0.3), -1.08, 1.75, 3.6, 1.08, 2.55, 3.96);
  for (const x of [-1.24, 1.24]) kit.box(painted(0x10161b, 0.08, 0.3), x - 0.02, 1.75, 2.75, x + 0.02, 2.45, 3.55);
  for (const x of [-0.85, 0.85]) kit.block(S.lamp, x, 0.95, 3.98, 0.36, 0.18, 0.08);
  for (const x of [-1, 1]) for (const z of [2.7, -1.9, -3.2]) wheel(kit, x * 1.02, z, 0.5, z > 0 ? 0.32 : 0.5);
  for (const x of [-0.6, 0.6]) {
    kit.bar(dark, [x, 1, 1.4], [x, 1.7, 1.5], 0.14);
    kit.bar(dark, [x, 1, -3.4], [x, 2.6, -3.3], 0.14);
  }
  kit.loft(dark, [[2.75, 0.2, 0.2, 0, -3.95], [3.35, 0.5, 0.42, 0, -3.95]], { sides: 14 }); // hopper
  kit.bar(dark, [0, 2.7, -4.1], [0, 1.5, -4.75], 0.42, 0.06); // chute
  for (const x of [-1, 1]) kit.block(painted(0xc4231b, 0.3), x * 0.9, 0.9, -4.12, 0.3, 0.12, 0.06);
}));
export const DRUM = { at: [0, 2.25, -0.9], tilt: 0.2 };
export const drum = () => make((kit) => kit.part(LIFE, () => { // lies along z, turns about it
  const rings = [[-2.7, 0.42], [-2.2, 0.62], [-0.9, 1.08], [0.7, 1.16], [1.6, 0.98], [2.1, 0.6], [2.2, 0.3]];
  kit.at(0, 0, 0, -Math.PI / 2, () => kit.loft(painted(0xd8d6cf, 0.5, 0.1), rings.map(([z, r]) => [z, r, r]), { lie: true, sides: 26 }));
  for (let i = 0; i < 34; i++) { // two spiral stripes
    const t = i / 33, z = -2 + t * 3.6, r = 0.7 + 0.5 * Math.sin(Math.min(t * 1.25, 1) * Math.PI * 0.62);
    for (const turn of [0, Math.PI]) {
      const a = t * 5 + turn, b = a + 5 / 33;
      kit.bar(painted(0xc98d3e, 0.5, 0.1), [Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(b) * r, Math.sin(b) * r, z + 0.11], 0.12, 0.05);
    }
  }
}));

export const drone = () => make((kit) => kit.part(LIFE, () => {
  kit.loft(painted(0x2a2e33, 0.4, 0.4), [[-0.05, 0.08, 0.14], [0, 0.13, 0.2], [0.07, 0.09, 0.14]], { sides: 14 });
  kit.tube(S.black, [0, -0.11, 0.1], [0, -0.11, 0.19], 0.045, 12);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    kit.bar(S.charcoal, [0, 0.02, 0], [x * 0.33, 0.05, z * 0.33], 0.03);
    kit.tube(S.steel, [x * 0.33, 0.03, z * 0.33], [x * 0.33, 0.1, z * 0.33], 0.03, 8);
    kit.at(x * 0.33, 0, z * 0.33, 0, () => kit.box(S.fan, -0.2, 0.1, -0.015, 0.2, 0.106, 0.015));
  }
  kit.block(S.beacon, 0, 0.07, -0.12, 0.04, 0.03, 0.04);
  for (const x of [-0.13, 0.13]) kit.bar(S.charcoal, [x, -0.04, 0], [x, -0.17, 0], 0.015);
}));

export const liftCar = () => make((kit) => kit.part(LIFE, () => { // origin: middle of its floor
  const w = 0.76, d = 0.68;
  kit.box(S.terrazzo, -w, -0.12, -d, w, 0, d);
  kit.box(S.steel, -w, 2.3, -d, w, 2.38, d);
  kit.box(S.steel, -w, 0, -d, -w + 0.03, 2.3, d);
  kit.box(S.steel, w - 0.03, 0, -d, w, 2.3, d);
  kit.box(S.mirror, -w, 0, -d, w, 2.3, -d + 0.03);
  kit.box(S.lamp, -0.5, 2.27, -0.4, 0.5, 2.3, 0.4);
  for (const x of [-w + 0.08, w - 0.08]) kit.bar(S.chrome, [x, 0.9, -d + 0.1], [x, 0.9, d - 0.1], 0.03);
  for (const x of [-0.12, 0, 0.12]) kit.tube(S.steel, [x, 2.38, 0], [x, 3, 0], 0.008, 6);
}));

// Total station on its tripod, and the drawing board two engineers lean over.
export const props = () => make((kit) => {
  kit.part(LIFE, () => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 2 * Math.PI;
      kit.bar(painted(0xe0b03a, 0.6), [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [Math.cos(a) * 0.07, 1.3, Math.sin(a) * 0.07], 0.04);
    }
    kit.tube(S.charcoal, [0, 1.3, 0], [0, 1.36, 0], 0.1, 14);
    kit.block(painted(0xe8e2cf, 0.5), 0, 1.36, 0, 0.17, 0.26, 0.13);
    kit.tube(S.black, [0, 1.5, -0.12], [0, 1.5, 0.14], 0.042, 12);
  });
});
export const board = () => make((kit) => kit.part(LIFE, () => {
  for (const x of [-0.5, 0.5]) for (const z of [-0.3, 0.3]) kit.bar(S.timber, [x, 0, z], [x * 0.9, 0.86, z * 0.9], 0.045);
  kit.block(S.timber, 0, 0.86, 0, 1.3, 0.03, 0.85);
  kit.block(S.white, 0, 0.89, 0, 0.84, 0.004, 0.594);
  kit.block(S.lamp, 0.5, 0.89, 0.28, 0.06, 0.05, 0.06);
}));
