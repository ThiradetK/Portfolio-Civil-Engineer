// Furniture, fittings and sanitary ware. Every piece stands on the floor with its back to z = 0 and
// faces +z, unless noted; place it with kit.at(x, y, z, angle, ...).
import { S } from "./skins.js";

// Pictures on the screens: cells of the 4 x 2 sheet drawn in scene/textures.js.
export const SCREEN = { gantt: 0, curve: 1, plan: 2, section: 3, sheet: 4, wire: 5, status: 6, site: 7 };
const cellOf = (cell) => {
  const u = (cell % 4) / 4, v = cell < 4 ? 0.5 : 0, e = 0.002;
  return [[u + e, v + e], [u + 0.25 - e, v + e], [u + 0.25 - e, v + 0.5 - e], [u + e, v + 0.5 - e]];
};

export function furnish(kit) {
  const { box, block, bar, tube, loft, sheet, at } = kit;
  const legs = (w, d, h, skin = S.charcoal, t = 0.04) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) block(skin, x * (w / 2 - t), 0, z * (d / 2 - t), t, h, t);
  };
  const f = {
    screen(w, h, y, z, cell) {
      box(S.black, -w / 2 - 0.015, y - 0.015, z - 0.035, w / 2 + 0.015, y + h + 0.015, z);
      sheet(S.screen, [[-w / 2, y, z + 0.003], [w / 2, y, z + 0.003], [w / 2, y + h, z + 0.003], [-w / 2, y + h, z + 0.003]], cellOf(cell));
    },
    // Swivel chair, centred on its own axis.
    chair(skin = S.fabric) {
      for (let i = 0; i < 5; i++) {
        const t = (i / 5) * 2 * Math.PI, x = Math.cos(t) * 0.28, z = Math.sin(t) * 0.28;
        bar(S.charcoal, [0, 0.1, 0], [x, 0.06, z], 0.035, 0.025);
        block(S.black, x, 0, z, 0.045, 0.05, 0.045);
      }
      tube(S.chrome, [0, 0.1, 0], [0, 0.42, 0], 0.025, 8);
      loft(skin, [[0.41, 0.2, 0.2], [0.44, 0.245, 0.24], [0.5, 0.24, 0.235], [0.515, 0.2, 0.2]], { soft: 4, sides: 14 });
      loft(skin, [[0.56, 0.17, 0.03, 0, -0.235], [0.62, 0.22, 0.035, 0, -0.245], [0.86, 0.21, 0.032, 0, -0.275], [0.95, 0.15, 0.02, 0, -0.285]], { soft: 4, sides: 14 });
      bar(S.charcoal, [0, 0.45, -0.18], [0, 0.62, -0.27], 0.05, 0.02);
      for (const x of [-0.26, 0.26]) {
        bar(S.charcoal, [x, 0.46, 0], [x, 0.66, 0], 0.025);
        bar(S.charcoal, [x, 0.67, -0.12], [x, 0.67, 0.12], 0.045, 0.02);
      }
    },
    // Desk with its user's side at +z.
    desk({ w = 1.4, cell = SCREEN.plan, chair = S.fabric, twin = false, top = S.timber } = {}) {
      box(top, -w / 2, 0.71, 0, w / 2, 0.74, 0.7);
      for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) {
        block(S.charcoal, x, 0, 0.35, 0.05, 0.03, 0.6);
        block(S.charcoal, x, 0.03, 0.35, 0.05, 0.68, 0.06);
      }
      block(S.white, w / 2 - 0.3, 0.05, 0.36, 0.38, 0.54, 0.5);
      for (const y of [0.22, 0.4]) block(S.charcoal, w / 2 - 0.3, y, 0.615, 0.36, 0.008, 0.01);
      for (const x of twin ? [-0.31, 0.31] : [0]) {
        at(x, 0.74, 0.2, twin ? -Math.sign(x) * 0.18 : 0, () => {
          block(S.charcoal, 0, 0, 0, 0.2, 0.012, 0.16);
          block(S.charcoal, 0, 0, -0.03, 0.04, 0.2, 0.03);
          f.screen(0.56, 0.32, 0.13, 0.015, cell);
        });
      }
      block(S.black, 0, 0.74, 0.46, 0.42, 0.015, 0.13);
      block(S.black, 0.3, 0.74, 0.46, 0.06, 0.025, 0.1);
      block(S.white, -w / 2 + 0.24, 0.74, 0.42, 0.21, 0.012, 0.297);
      tube(S.ceramic, [-w / 2 + 0.16, 0.74, 0.16], [-w / 2 + 0.16, 0.83, 0.16], 0.038, 10);
      at(0.04, 0, 0.98, Math.PI, () => f.chair(chair));
    },
    // Table with chairs on both long sides (length along x), centred.
    table({ w = 2.8, d = 1.1, seats = 3, chair = S.fabric, top = S.timberDark, heads = false } = {}) {
      loft(top, [[0.7, w / 2 - 0.02, d / 2 - 0.02], [0.71, w / 2, d / 2], [0.735, w / 2, d / 2], [0.745, w / 2 - 0.01, d / 2 - 0.01]], { soft: 7, sides: 28 });
      for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) {
        block(S.charcoal, x, 0.03, 0, 0.1, 0.67, 0.4);
        block(S.charcoal, x, 0, 0, 0.12, 0.03, d * 0.7);
      }
      for (let i = 0; i < seats; i++) {
        const x = ((i + 0.5) / seats - 0.5) * (w - 0.2);
        at(x, 0, d / 2 + 0.3, Math.PI, () => f.chair(chair));
        at(x, 0, -d / 2 - 0.3, 0, () => f.chair(chair));
      }
      if (heads) {
        at(-w / 2 - 0.3, 0, 0, Math.PI / 2, () => f.chair(chair));
        at(w / 2 + 0.3, 0, 0, -Math.PI / 2, () => f.chair(chair));
      }
    },
    sofa(w = 2, skin = S.fabricGold) {
      const soft = { soft: 6, sides: 20 };
      loft(skin, [[0.1, w / 2 - 0.02, 0.4, 0, 0.42], [0.14, w / 2, 0.42, 0, 0.42], [0.3, w / 2, 0.42, 0, 0.42], [0.32, w / 2 - 0.02, 0.4, 0, 0.42]], soft);
      loft(skin, [[0.3, w / 2, 0.1, 0, 0.11], [0.72, w / 2, 0.09, 0, 0.09], [0.78, w / 2 - 0.03, 0.06, 0, 0.08]], soft);
      for (const x of [-1, 1]) loft(skin, [[0.12, 0.09, 0.4, x * (w / 2 - 0.09), 0.42], [0.54, 0.09, 0.4, x * (w / 2 - 0.09), 0.42], [0.58, 0.07, 0.38, x * (w / 2 - 0.09), 0.42]], soft);
      const n = Math.round((w - 0.36) / 0.7), step = (w - 0.4) / n;
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + 0.2 + (i + 0.5) * step;
        loft(skin, [[0.32, step / 2 - 0.02, 0.29, x, 0.52], [0.35, step / 2 - 0.01, 0.3, x, 0.52], [0.43, step / 2 - 0.01, 0.3, x, 0.52], [0.455, step / 2 - 0.05, 0.26, x, 0.52]], soft);
      }
      for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [0.1, 0.74]) block(S.charcoal, x, 0, z, 0.03, 0.12, 0.03);
    },
    coffeeTable(w = 1, d = 0.6) {
      loft(S.timber, [[0.33, w / 2, d / 2], [0.36, w / 2, d / 2]], { soft: 3, sides: 24 });
      legs(w * 0.75, d * 0.75, 0.33);
      block(S.white, 0.1, 0.36, 0, 0.21, 0.015, 0.29);
    },
    plant(h = 1.5, pot = S.concreteDark) {
      loft(pot, [[0, 0.16, 0.16], [0.36, 0.22, 0.22], [0.36, 0.19, 0.19], [0.32, 0.18, 0.18]], { sides: 14 });
      for (let i = 0; i < 15; i++) {
        const t = i * 2.4, lean = 0.12 + (i % 5) * 0.075, top = h * (0.55 + ((i * 7) % 10) / 22);
        const [c, s] = [Math.cos(t), Math.sin(t)], tip = [c * lean * 2.2, top, s * lean * 2.2], mid = [c * lean, top * 0.8, s * lean];
        const across = [-s * 0.05, 0, c * 0.05];
        const side = (p, k) => p.map((v, j) => v + across[j] * k);
        sheet(i % 3 ? S.leafDark : S.leaf, [side([c * 0.03, 0.32, s * 0.03], -0.4), side([c * 0.03, 0.32, s * 0.03], 0.4), side(mid, 1), side(mid, -1)]);
        sheet(i % 3 ? S.leafDark : S.leaf, [side(mid, -1), side(mid, 1), side(tip, 0.1), side(tip, -0.1)]);
      }
    },
    cabinet(w = 1.6, h = 1.1, skin = S.white) {
      box(skin, -w / 2, 0.06, 0, w / 2, h, 0.42);
      box(S.charcoal, -w / 2 + 0.03, 0, 0.03, w / 2 - 0.03, 0.06, 0.38);
      const n = Math.round(w / 0.45);
      for (let i = 1; i < n; i++) box(S.charcoal, -w / 2 + (i * w) / n - 0.004, 0.08, 0.418, -w / 2 + (i * w) / n + 0.004, h - 0.02, 0.424);
      for (let i = 0; i < n; i++) block(S.chrome, -w / 2 + ((i + 0.85) * w) / n, h * 0.55, 0.43, 0.012, 0.14, 0.015);
    },
    // Open shelves of ring binders.
    shelves(w = 1.8, h = 2) {
      for (const x of [-w / 2 + 0.015, w / 2 - 0.015]) block(S.timber, x, 0, 0.18, 0.03, h, 0.36);
      box(S.timber, -w / 2, 0, 0, w / 2, h, 0.02);
      const colours = [S.fabricBlue, S.white, S.fabricGold, S.charcoal, S.white, S.grey];
      for (let r = 0; r * 0.4 < h - 0.1; r++) {
        block(S.timber, 0, 0.06 + r * 0.4, 0.18, w - 0.04, 0.025, 0.35);
        for (let i = 0; i < Math.floor((w - 0.1) / 0.075); i++) {
          if ((i * 7 + r * 5) % 9 < 2) continue;
          block(colours[(i * 3 + r) % 6], -w / 2 + 0.08 + i * 0.075, 0.085 + r * 0.4, 0.19, 0.066, 0.29, 0.26);
        }
      }
    },
    rack() {
      box(S.black, -0.3, 0, 0, 0.3, 2, 0.95);
      for (let i = 0; i < 11; i++) {
        box(S.charcoal, -0.26, 0.12 + i * 0.165, 0.95, 0.26, 0.26 + i * 0.165, 0.965);
        block(i % 4 ? S.signal : S.beacon, -0.2 + (i % 3) * 0.05, 0.18 + i * 0.165, 0.97, 0.02, 0.012, 0.01);
      }
    },
    // Main switchboard, `n` panels wide.
    switchboard(n = 3) {
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.8;
        block(S.grey, x, 0.08, 0.3, 0.78, 2, 0.6);
        block(S.charcoal, x, 0, 0.3, 0.76, 0.08, 0.56);
        block(S.charcoal, x, 1.5, 0.605, 0.3, 0.22, 0.015);
        for (const k of [-0.12, 0, 0.12]) block([S.beacon, S.lamp, S.signal][Math.round(k / 0.12 + 1)], x + k, 1.84, 0.605, 0.035, 0.035, 0.02);
        block(S.chrome, x + 0.3, 0.95, 0.61, 0.03, 0.22, 0.03);
      }
    },
    whiteboard(w = 2, cell = SCREEN.section) {
      box(S.chrome, -w / 2 - 0.02, 0.88, 0, w / 2 + 0.02, 2.02, 0.02);
      box(S.white, -w / 2, 0.9, 0.02, w / 2, 2, 0.025);
      sheet(S.screen, [[-w / 2 + 0.15, 1.05, 0.03], [-w / 2 + 1.15, 1.05, 0.03], [-w / 2 + 1.15, 1.7, 0.03], [-w / 2 + 0.15, 1.7, 0.03]], cellOf(cell));
      box(S.chrome, -w / 2, 0.84, 0.02, w / 2, 0.86, 0.09);
    },
    videoWall(cols = 4, rows = 2, cells = [SCREEN.gantt, SCREEN.curve, SCREEN.status, SCREEN.plan]) {
      const w = 1.05, h = 0.6;
      box(S.charcoal, (-cols * w) / 2 - 0.1, 0.72, 0, (cols * w) / 2 + 0.1, 0.84 + rows * h, 0.08);
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        at((c - (cols - 1) / 2) * w, 0, 0, 0, () => f.screen(w - 0.03, h - 0.03, 0.79 + r * h, 0.12, cells[(c + r * 2) % cells.length]));
      }
    },
    reception(w = 3) {
      loft(S.timber, [[0, w / 2 - 0.06, 0.3, 0, 0.35], [0.05, w / 2, 0.36, 0, 0.35], [1.02, w / 2, 0.36, 0, 0.35]], { soft: 8, sides: 28 });
      loft(S.white, [[1.02, w / 2 + 0.05, 0.42, 0, 0.35], [1.07, w / 2 + 0.05, 0.42, 0, 0.35]], { soft: 8, sides: 28 });
      box(S.lamp, -w / 2 + 0.2, 0.06, 0.712, w / 2 - 0.2, 0.09, 0.72);
      for (const x of [-0.7, 0.7]) at(x, 0.95, 0.1, Math.PI, () => f.screen(0.5, 0.3, 0.14, 0.02, SCREEN.status));
      for (const x of [-0.7, 0.7]) at(x, 0, -0.45, 0, () => f.chair(S.fabric));
    },
    pantry(w = 2.6) {
      box(S.timberDark, -w / 2, 0.08, 0, w / 2, 0.86, 0.58);
      box(S.terrazzo, -w / 2 - 0.01, 0.86, 0, w / 2 + 0.01, 0.9, 0.62);
      box(S.tile, -w / 2, 0.9, 0, w / 2, 1.45, 0.02);
      box(S.white, -w / 2, 1.45, 0, w / 2 - 0.75, 2.1, 0.34);
      box(S.steel, w / 2 - 0.7, 0, 0.02, w / 2, 1.8, 0.66); // fridge
      box(S.charcoal, w / 2 - 0.7, 1.1, 0.655, w / 2, 1.11, 0.665);
      block(S.chrome, w / 2 - 0.63, 1.2, 0.68, 0.02, 0.4, 0.03);
      f.sinkBowl(-w / 2 + 0.6, 0.9, 0.32);
      block(S.black, -w / 2 + 1.25, 0.9, 0.25, 0.48, 0.28, 0.36); // microwave
      block(S.charcoal, -w / 2 + 1.7, 0.9, 0.24, 0.24, 0.36, 0.34); // coffee machine
      block(S.chrome, -w / 2 + 1.7, 0.98, 0.42, 0.12, 0.02, 0.06);
    },
    sinkBowl(x, y, z) {
      box(S.steel, x - 0.24, y - 0.01, z - 0.19, x + 0.24, y + 0.006, z + 0.19);
      box(S.charcoal, x - 0.21, y + 0.004, z - 0.16, x + 0.21, y + 0.009, z + 0.16);
      f.tap(x, y, z - 0.18);
    },
    tap(x, y, z) {
      tube(S.chrome, [x, y, z], [x, y + 0.2, z], 0.013, 8);
      tube(S.chrome, [x, y + 0.195, z], [x, y + 0.18, z + 0.15], 0.011, 8);
      bar(S.chrome, [x, y + 0.1, z], [x + 0.06, y + 0.12, z], 0.014);
    },

    // ---- Sanitary ware ----
    // Pan with its cistern in the wall behind it.
    toilet() {
      loft(S.ceramic, [
        [0, 0.11, 0.16, 0, 0.26], [0.05, 0.1, 0.15, 0, 0.26], [0.2, 0.12, 0.19, 0, 0.29], [0.32, 0.175, 0.255, 0, 0.31],
        [0.39, 0.185, 0.27, 0, 0.32], [0.4, 0.18, 0.265, 0, 0.32],
      ], { soft: 2.3, sides: 22 });
      loft(S.white, [[0.4, 0.185, 0.225, 0, 0.36], [0.412, 0.19, 0.23, 0, 0.36], [0.425, 0.185, 0.225, 0, 0.36], [0.43, 0.15, 0.19, 0, 0.36]], { soft: 2.3, sides: 22 });
      block(S.ceramic, 0, 0.12, 0.06, 0.3, 0.27, 0.12);
      block(S.chrome, 0, 1.02, 0.006, 0.22, 0.15, 0.012);
      tube(S.chrome, [0.34, 0.68, 0.36], [0.34, 0.68, 0.48], 0.012, 8);
      tube(S.white, [0.34, 0.66, 0.37], [0.34, 0.66, 0.47], 0.055, 12);
      tube(S.chrome, [-0.32, 0.55, 0.02], [-0.32, 0.55, 0.06], 0.015, 8); // hand spray
      tube(S.chrome, [-0.32, 0.42, 0.07], [-0.32, 0.56, 0.07], 0.018, 8);
    },
    urinal() {
      loft(S.ceramic, [
        [0.45, 0.08, 0.06, 0, 0.1], [0.52, 0.15, 0.15, 0, 0.16], [0.62, 0.17, 0.165, 0, 0.17], [0.68, 0.17, 0.12, 0, 0.12],
        [0.95, 0.165, 0.06, 0, 0.06], [1.08, 0.13, 0.05, 0, 0.05],
      ], { soft: 2.6, sides: 20 });
      loft(S.charcoal, [[0.655, 0.12, 0.05, 0, 0.21], [0.69, 0.12, 0.05, 0, 0.21]], { sides: 16 });
      tube(S.chrome, [0, 1.08, 0.04], [0, 1.3, 0.04], 0.014, 8);
      block(S.chrome, 0, 1.22, 0.04, 0.07, 0.09, 0.05);
      tube(S.chrome, [0, 0.46, 0.09], [0, 0.34, 0.09], 0.022, 8);
      tube(S.chrome, [0, 0.35, 0.09], [0, 0.35, 0], 0.02, 8);
    },
    // Counter with `n` bowls, a mirror above and the traps below.
    basins(n = 2, w = 1.5) {
      box(S.terrazzo, -w / 2, 0.8, 0, w / 2, 0.85, 0.5);
      box(S.terrazzo, -w / 2, 0.7, 0.47, w / 2, 0.8, 0.5);
      for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) bar(S.charcoal, [x, 0.55, 0.02], [x, 0.78, 0.4], 0.03);
      box(S.mirror, -w / 2 + 0.02, 1.05, 0, w / 2 - 0.02, 1.95, 0.02);
      box(S.lamp, -w / 2 + 0.1, 1.99, 0, w / 2 - 0.1, 2.02, 0.05);
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w;
        loft(S.ceramic, [[0.85, 0.15, 0.12, x, 0.27], [0.95, 0.21, 0.165, x, 0.27], [0.965, 0.21, 0.165, x, 0.27], [0.955, 0.185, 0.14, x, 0.27], [0.875, 0.1, 0.08, x, 0.27]], { soft: 2.6, sides: 20 });
        f.tap(x, 0.85, 0.07);
        tube(S.chrome, [x, 0.8, 0.27], [x, 0.6, 0.27], 0.018, 8);
        tube(S.chrome, [x, 0.6, 0.27], [x, 0.6, 0.02], 0.018, 8);
      }
      block(S.chrome, w / 2 - 0.1, 0.85, 0.2, 0.07, 0.17, 0.07); // soap
    },
    // Fold-down and fixed grab rails, as an accessible toilet needs.
    grabRails() {
      tube(S.chrome, [-0.42, 0.7, 0.05], [-0.42, 0.7, 0.75], 0.017, 10);
      tube(S.chrome, [0.42, 0.7, 0.05], [0.42, 0.7, 0.75], 0.017, 10);
      tube(S.chrome, [-0.42, 0.7, 0.75], [-0.42, 0.7, 0.8], 0.017, 10);
    },

    // ---- Materials lab ----
    press() { // compression machine for concrete cylinders
      block(S.fireDoor, 0, 0, 0.35, 0.7, 0.9, 0.6);
      for (const x of [-0.22, 0.22]) tube(S.chrome, [x, 0.9, 0.35], [x, 1.75, 0.35], 0.04, 12);
      block(S.fireDoor, 0, 1.72, 0.35, 0.66, 0.24, 0.42);
      tube(S.steel, [0, 0.9, 0.35], [0, 1.03, 0.35], 0.14, 20);
      tube(S.concrete, [0, 1.03, 0.35], [0, 1.33, 0.35], 0.075, 20); // 150 x 300 cylinder
      tube(S.steel, [0, 1.33, 0.35], [0, 1.72, 0.35], 0.11, 20);
      at(0.62, 0.95, 0.2, 0, () => {
        block(S.charcoal, 0, -0.95, 0.05, 0.08, 0.95, 0.08);
        f.screen(0.36, 0.26, 0.08, 0.08, SCREEN.curve);
      });
    },
    cylinders(rows = 2, count = 6) {
      for (let r = 0; r < rows; r++) for (let i = 0; i < count; i++) tube(S.concrete, [(i - count / 2 + 0.5) * 0.18, 0, 0.12 + r * 0.18], [(i - count / 2 + 0.5) * 0.18, 0.3, 0.12 + r * 0.18], 0.075, 14);
    },
    curingTank(w = 2) {
      box(S.steel, -w / 2, 0, 0, w / 2, 0.6, 0.03);
      box(S.steel, -w / 2, 0, 0.77, w / 2, 0.6, 0.8);
      for (const x of [-w / 2, w / 2 - 0.03]) box(S.steel, x, 0, 0.03, x + 0.03, 0.6, 0.77);
      box(S.waterCold, -w / 2 + 0.03, 0.44, 0.03, w / 2 - 0.03, 0.47, 0.77);
      at(0, 0.17, 0.12, 0, () => f.cylinders(3, 9));
    },
    plotter() {
      block(S.white, 0, 0.75, 0.3, 1.5, 0.28, 0.42);
      block(S.charcoal, 0, 0.8, 0.515, 1.3, 0.07, 0.02);
      for (const x of [-0.65, 0.65]) block(S.charcoal, x, 0, 0.3, 0.05, 0.75, 0.5);
      sheet(S.screen, [[-0.45, 0.32, 0.6], [0.45, 0.32, 0.6], [0.45, 0.82, 0.53], [-0.45, 0.82, 0.53]], cellOf(SCREEN.section));
    },

    // ---- Building fittings ----
    hoseCabinet() {
      box(S.fireDoor, -0.4, 0.9, 0, 0.4, 1.8, 0.2);
      box(S.charcoal, -0.33, 1, 0.2, 0.33, 1.7, 0.205);
      tube(S.fire, [0, 1.35, 0.205], [0, 1.35, 0.23], 0.24, 24);
      tube(S.chrome, [0, 1.35, 0.23], [0, 1.35, 0.25], 0.06, 14);
      tube(S.fire, [0.58, 0.12, 0.11], [0.58, 0.58, 0.11], 0.075, 14); // extinguisher
      tube(S.black, [0.58, 0.58, 0.11], [0.58, 0.68, 0.11], 0.025, 8);
    },
    exitSign() {
      box(S.exit, -0.18, 0, -0.015, 0.18, 0.14, 0.015);
    },
    pendant(length, drop = 0.3) { // linear lamp along x, hung from `drop` above
      box(S.charcoal, -length / 2, 0.012, -0.035, length / 2, 0.06, 0.035);
      box(S.lamp, -length / 2 + 0.01, 0, -0.03, length / 2 - 0.01, 0.012, 0.03);
      for (const x of [-length / 2 + 0.2, length / 2 - 0.2]) bar(S.chrome, [x, 0.06, 0], [x, drop, 0], 0.006);
    },
    // Glass partition along x from 0 to w, with steel posts.
    glassWall(w, h = 2.6) {
      const n = Math.max(Math.round(w / 1.2), 1);
      box(S.frame, 0, 0, -0.025, w, 0.05, 0.025);
      box(S.frame, 0, h - 0.05, -0.025, w, h, 0.025);
      for (let i = 0; i <= n; i++) block(S.frame, Math.min(Math.max((i * w) / n, 0.02), w - 0.02), 0.05, 0, 0.04, h - 0.1, 0.05);
      sheet(S.clear, [[0, 0.05, 0], [w, 0.05, 0], [w, h - 0.05, 0], [0, h - 0.05, 0]]);
    },
  };
  return f;
}
