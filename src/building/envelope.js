// The skin: glass front, concrete panels with punched windows, sun fins round the box, roof edge,
// terrace, escape stair and the signs.
import {
  ATRIUM, BEAM, BOX, CANTILEVER, ESCAPE, ESCAPE_DOOR, GUARD, LEVELS, LIFT, ROOF, SLAB, STAIR, TOWER_TOP, plateOf, risersIn,
} from "./plan.js";
import { wallWithOpenings } from "./structure.js";
import { S } from "./skins.js";

// Ways through the glass front, jamb to jamb: the entrance, and the doors to the terrace.
const ENTRANCE = [-1.25, 1.3], TERRACE = [3.93, 6.37];
const inBox = (storey) => storey >= BOX.from && storey < BOX.to;

export function buildEnvelope(kit) {
  // A glazed wall between two points on plan: posts, rails and panes.
  const glazing = ({ axis, at, from, to, y0, y1, storey, out, name, module = 1.25, transom = 0.95 }) => {
    const n = Math.max(Math.round((to - from) / module), 1), step = (to - from) / n;
    const box = (skin, a, b, low, high, t) => (axis === "x"
      ? kit.box(skin, a, low, at - t / 2, b, high, at + t / 2)
      : kit.box(skin, at - t / 2, low, a, at + t / 2, high, b));
    for (let group = 0; group < n; group += 2) {
      const count = Math.min(2, n - group);
      const a = from + group * step, b = a + count * step;
      kit.part({ layer: "facade", kind: "Curtain wall unit", name: `${name}-${group / 2 + 1}`, storey, out }, () => {
        box(S.frame, a, b, y0, y0 + 0.07, 0.12);
        box(S.frame, a, b, y1 - 0.07, y1, 0.12);
        box(S.frame, a, b, y0 + transom, y0 + transom + 0.05, 0.1);
        for (let i = 0; i <= count; i++) box(S.frame, a + i * step - 0.03, a + i * step + 0.03, y0, y1, 0.14);
        const sign = out[0] + out[1];
        const p = (t, y) => (axis === "x" ? [t, y, at] : [at, y, t]);
        const [l, r] = (axis === "x") === (sign > 0) ? [a, b] : [b, a];
        kit.sheet(S.glass, [p(l, y0), p(r, y0), p(r, y1), p(l, y1)]);
      });
    }
  };
  // Concrete panels, each with a window (or none).
  const panels = ({ axis, at, from, to, y0, y1, storey, out, name, width = 2.8, window: hole, door }) => {
    const n = Math.max(Math.round((to - from) / width), 1), step = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const a = from + i * step + 0.01, b = a + step - 0.02;
      const opening = hole?.(i, a, b) ?? null, doorway = door?.(a, b);
      kit.part({ layer: "envelope", kind: "Wall panel", name: `${name}-${i + 1}`, storey, out, drawn: true }, () => {
        wallWithOpenings(kit, S.panel, { axis, at, from: a, to: b, y0, y1, thick: 0.18 }, opening ?? doorway ? [opening ?? doorway] : []);
      });
      if (!opening) continue;
      const [w0, w1, sill, head] = opening;
      kit.part({ layer: "facade", kind: "Window", name: `W-${name}-${i + 1}`, storey, out }, () => {
        const box = (skin, l, r, low, high, t) => (axis === "x"
          ? kit.box(skin, l, low, at - t / 2, r, high, at + t / 2)
          : kit.box(skin, at - t / 2, low, l, at + t / 2, high, r));
        const low = y0 + sill, high = y0 + head;
        box(S.frame, w0, w1, low, low + 0.06, 0.24);
        box(S.frame, w0, w1, high - 0.06, high, 0.24);
        box(S.frame, w0, w0 + 0.05, low, high, 0.24);
        box(S.frame, w1 - 0.05, w1, low, high, 0.24);
        if (w1 - w0 > 1.3) box(S.frame, (w0 + w1) / 2 - 0.025, (w0 + w1) / 2 + 0.025, low, high, 0.1);
        const p = (t, y) => (axis === "x" ? [t, y, at] : [at, y, t]);
        const [l, r] = (axis === "x") === (out[0] + out[1] > 0) ? [w0, w1] : [w1, w0];
        kit.sheet(S.glass, [p(l, low), p(r, low), p(r, high), p(l, high)]);
      });
    }
  };

  for (let s = 0; s < ROOF; s++) {
    const p = plateOf(inBox(s) ? BOX.from : 0), box = inBox(s);
    const y0 = LEVELS[s], y1 = LEVELS[s + 1], id = `L${s + 1}`;
    const west = p.x0 + 0.09, east = p.x1 - 0.09, back = p.z0 + 0.09, front = p.z1 - 0.1;
    const head = y1 - BEAM.h;
    const upper = s === BOX.to; // the top storey opens on to the terrace
    const from = p.x0 + 0.18, to = p.x1 - 0.1, door = s === 0 ? ENTRANCE : upper ? TERRACE : null;
    const stretches = door ? [["a", from, door[0]], ["b", door[1], to]] : [["", from, to]]; // the glass runs right up to the doors
    for (const [side, x0, x1] of stretches) {
      glazing({ axis: "x", at: front, from: x0, to: x1, y0, y1: head, storey: s, out: [0, 1], name: `F-${id}${side}`, transom: s === 0 ? 2.6 : 0.95 });
    }
    const punched = (seed) => (i, a, b) => {
      const w = [1.1, 1.7, 0.8][(i + seed) % 3], mid = (a + b) / 2 + [(b - a) * 0.12, 0, -(b - a) * 0.12][(i * 2 + seed) % 3];
      return [mid - w / 2, mid + w / 2, s === 0 ? 0.9 : [0.3, 0.9, 0.3][(i + seed) % 3], s === 0 ? 3.2 : 2.7];
    };
    const top = y1 - SLAB;
    if (box) glazing({ axis: "z", at: p.x1 - 0.1, from: p.z0 + 0.18, to: p.z1 - 0.1, y0, y1: head, storey: s, out: [1, 0], name: `R-${id}` });
    else panels({ axis: "z", at: east, from: p.z0, to: front, y0, y1: top, storey: s, out: [1, 0], name: `R-${id}`, window: punched(s) });
    panels({ axis: "z", at: west, from: STAIR.z1, to: front, y0, y1: top, storey: s, out: [-1, 0], name: `L-${id}`, window: punched(s + 1) });
    panels({
      axis: "x", at: back, from: LIFT.x1, to: 2.6, y0, y1: top, storey: s, out: [0, -1], name: `B-${id}`,
      window: (i) => (i ? [0.86, 1.7, 1.85, 2.55] : [-1.72, -0.2, 1.85, 2.55]), // washrooms: high, a tenth of the floor or more
    });
    // Behind the escape stair the wall is solid but for the fire door, so a fire inside cannot reach the stair.
    const { x0: d0, x1: d1, h: dh } = ESCAPE_DOOR;
    panels({
      axis: "x", at: back, from: 2.6, to: p.x1 - 0.18, y0, y1: top, storey: s, out: [0, -1], name: `D-${id}`, width: 2.7,
      door: (a, b) => (a < d0 && b > d1 ? [d0, d1, 0, dh] : null),
    });
    kit.part({ layer: "envelope", kind: "Fire door", name: `FD-${id}`, storey: s, out: [0, -1], spec: "Self-closing, opens outwards" }, () => {
      const y = y0;
      kit.box(S.charcoal, d0, y, back - 0.1, d0 + 0.05, y + dh, back + 0.1);
      kit.box(S.charcoal, d1 - 0.05, y, back - 0.1, d1, y + dh, back + 0.1);
      kit.box(S.charcoal, d0, y + dh - 0.05, back - 0.1, d1, y + dh, back + 0.1);
      kit.box(S.fireDoor, d0 + 0.05, y + 0.01, back - 0.05, d1 - 0.05, y + dh - 0.05, back);
      kit.bar(S.chrome, [d0 + 0.12, y + 1, back + 0.06], [d1 - 0.12, y + 1, back + 0.06], 0.035); // panic bar
      kit.box(S.exit, d0 + 0.2, y + dh + 0.12, back + 0.1, d1 - 0.2, y + dh + 0.3, back + 0.14);
    });
    if (upper) {
      kit.part({ layer: "facade", kind: "Terrace door", name: "Sliding doors", storey: s, out: [0, 1] }, () => {
        const [x0, x1] = TERRACE;
        kit.box(S.frame, x0, y0 + 2.3, front - 0.07, x1, y0 + 2.4, front + 0.07);
        kit.box(S.frame, x0, head - 0.07, front - 0.06, x1, head, front + 0.06);
        kit.sheet(S.glass, [[x0, y0 + 2.4, front], [x1, y0 + 2.4, front], [x1, head, front], [x0, head, front]]);
        kit.sheet(S.glass, [[x0, y0, front], [x0 + 1.2, y0, front], [x0 + 1.2, y0 + 2.3, front], [x0, y0 + 2.3, front]]);
        kit.box(S.frame, x0 + 1.18, y0, front - 0.05, x0 + 1.24, y0 + 2.3, front + 0.05);
      });
    }
  }

  // Dark band on every floor edge; the box gets a deeper frame with a gold lining.
  LEVELS.forEach((y, level) => {
    if (level === 0) return;
    const p = plateOf(level), box = level >= BOX.from && level <= BOX.to;
    const low = y - (box ? CANTILEVER.h + 0.02 : 0.5), high = y + (box ? 0.1 : 0.04), t = box ? 0.14 : 0.08;
    const skin = box ? S.charcoal : S.panel;
    kit.part({ layer: "facade", kind: "Edge band", name: `EB-${level + 1}`, storey: level, out: [0, 0] }, () => {
      kit.box(skin, p.x0, low, p.z1, p.x1 + (box ? t : 0), high, p.z1 + t);
      kit.box(skin, p.x1, low, p.z0, p.x1 + t, high, p.z1);
      if (!box) return;
      kit.box(S.gold, p.x0, low - 0.03, p.z1 - 0.5, p.x1 + t, low, p.z1 + t + 0.02);
      kit.box(S.gold, p.x1 - 0.5, low - 0.03, p.z0, p.x1 + t + 0.02, low, p.z1);
    });
  });
  // The underside of the box, lined in timber, with lights over the forecourt.
  kit.part({ layer: "facade", kind: "Soffit", name: "Timber soffit", storey: BOX.from }, () => {
    const y = LEVELS[BOX.from] - 0.74;
    kit.box(S.timber, -8, y, 6.02, 9.8, y + 0.03, 8.2);
    kit.box(S.timber, 8.02, y, -6, 9.8, y + 0.03, 6.02);
    for (let x = -6.5; x < 9; x += 2.6) kit.box(S.lamp, x - 0.5, y - 0.02, 7.05, x + 0.5, y, 7.13);
  });

  // Fins that turn with the sun. They pivot in the shader (material "fin").
  for (let s = BOX.from; s < BOX.to; s++) {
    const y0 = LEVELS[s] + 0.12, y1 = LEVELS[s + 1] - 0.74, p = plateOf(s);
    const row = (count, spot, out, name) => {
      for (let i = 0; i < count; i += 6) {
        kit.part({ layer: "facade", kind: "Sun fins", name: `${name}-${i / 6 + 1}`, storey: s, out }, () => {
          for (let k = i; k < Math.min(i + 6, count); k++) {
            const [x, z, turn] = spot(k);
            kit.at(x, 0, z, turn, () => kit.box(S.fin, -0.025, y0, -0.19, 0.025, y1, 0.19));
          }
        });
      }
    };
    row(42, (k) => [p.x0 + 0.2 + k * 0.425, p.z1 + 0.22 - 0.02, 0], [0, 1], `FF-L${s + 1}`);
    row(32, (k) => [p.x1 + 0.2, p.z1 - 0.3 - k * 0.435, Math.PI / 2], [1, 0], `FR-L${s + 1}`);
  }

  // Entrance: sliding doors standing open, and a steel canopy.
  const front = plateOf(0).z1 - 0.1;
  kit.part({ layer: "facade", kind: "Entrance", name: "Sliding doors", storey: 0, out: [0, 1] }, () => {
    const y0 = LEVELS[0], y1 = LEVELS[1] - BEAM.h;
    const [x0, x1] = ENTRANCE;
    kit.box(S.frame, x0, y0 + 2.55, front - 0.08, x1, y0 + 2.75, front + 0.08);
    kit.sheet(S.glass, [[x0, y0 + 2.75, front], [x1, y0 + 2.75, front], [x1, y1, front], [x0, y1, front]]);
    for (const [a, b] of [[x0, x0 + 0.5], [x1 - 0.5, x1]]) {
      kit.sheet(S.clear, [[a, y0, front - 0.1], [b, y0, front - 0.1], [b, y0 + 2.55, front - 0.1], [a, y0 + 2.55, front - 0.1]]);
      kit.box(S.chrome, (a + b) / 2 - 0.02, y0 + 0.8, front - 0.06, (a + b) / 2 + 0.02, y0 + 1.6, front - 0.02);
      for (const x of [a, b]) kit.box(S.frame, x - 0.025, y0, front - 0.14, x + 0.025, y0 + 2.55, front - 0.06);
    }
  });
  kit.part({ layer: "facade", kind: "Canopy", name: "Entrance canopy", storey: 0, out: [0, 1] }, () => {
    const y = 3.45; // 3.25 m clear above the pavement is the rule
    kit.box(S.charcoal, -2.2, y, front + 0.1, 2.2, y + 0.16, front + 2.6);
    kit.box(S.gold, -2.22, y - 0.02, front + 2.6, 2.22, y + 0.18, front + 2.64);
    kit.box(S.lamp, -1.7, y - 0.02, front + 1.2, 1.7, y, front + 1.28);
    for (const x of [-2, 2]) kit.bar(S.rail, [x, y + 0.16, front + 2.3], [x, y + 0.95, front + 0.1], 0.04);
  });

  // ---- Roof edge, skylight and terrace ----
  const roof = LEVELS[ROOF], p = plateOf(ROOF);
  kit.part({ layer: "envelope", kind: "Parapet", name: "PW-1", storey: ROOF, drawn: true }, () => {
    const t = 0.16, h = GUARD - 0.05;
    kit.box(S.panel, p.x0, roof, p.z1 - t, p.x1, roof + h, p.z1);
    kit.box(S.panel, p.x1 - t, roof, p.z0, p.x1, roof + h, p.z1 - t);
    kit.box(S.panel, LIFT.x1, roof, p.z0, p.x1 - t, roof + h, p.z0 + t);
    kit.box(S.panel, p.x0, roof, STAIR.z1, p.x0 + t, roof + h, p.z1 - t);
    kit.box(S.charcoal, p.x0 - 0.04, roof + h, p.z1 - t - 0.04, p.x1 + 0.04, roof + h + 0.05, p.z1 + 0.04);
    kit.box(S.charcoal, p.x1 - t - 0.04, roof + h, p.z0, p.x1 + 0.04, roof + h + 0.05, p.z1);
  });
  kit.part({ layer: "facade", kind: "Skylight", name: "SK-1, vents open", storey: ROOF }, () => {
    const { x0, x1, z0, z1 } = ATRIUM, h = 0.45, mid = (z0 + z1) / 2;
    for (const z of [z0, z1]) kit.box(S.charcoal, x0 - 0.12, roof, z - 0.12, x1 + 0.12, roof + h, z + 0.12);
    for (const x of [x0, x1]) kit.box(S.charcoal, x - 0.12, roof, z0, x + 0.12, roof + h, z1);
    for (const x of [-1.15, 1.05]) kit.bar(S.frame, [x, roof + h, z0], [x, roof + h, z1], 0.07);
    // Fixed panes at the sides; the middle ones stand open.
    kit.sheet(S.clear, [[x0, roof + h, z1], [-1.15, roof + h, z1], [-1.15, roof + h, z0], [x0, roof + h, z0]]);
    kit.sheet(S.clear, [[1.05, roof + h, z1], [x1, roof + h, z1], [x1, roof + h, z0], [1.05, roof + h, z0]]);
    for (const [hinge, sign] of [[z0, -1], [z1, 1]]) {
      const tip = hinge + sign * 0.5;
      kit.sheet(S.clear, [[-1.15, roof + h, hinge], [1.05, roof + h, hinge], [1.05, roof + h + mid - z0, tip], [-1.15, roof + h + mid - z0, tip]]);
      for (const x of [-1.15, 1.05]) kit.bar(S.frame, [x, roof + h, hinge], [x, roof + h + mid - z0, tip], 0.05);
    }
  });
  const ty = LEVELS[BOX.to], tp = plateOf(BOX.to);
  kit.part({ layer: "facade", kind: "Terrace", name: "Storey 6 terrace", storey: BOX.to }, () => {
    kit.box(S.timberDark, -7.9, ty, 6.02, 9.7, ty + 0.04, 8.1);
    kit.box(S.timberDark, 8.02, ty, -5.9, 9.7, ty + 0.04, 6.02);
    const rail = (a, b) => {
      kit.sheet(S.clear, [[a[0], ty + 0.1, a[1]], [b[0], ty + 0.1, b[1]], [b[0], ty + GUARD - 0.05, b[1]], [a[0], ty + GUARD - 0.05, a[1]]]);
      kit.bar(S.rail, [a[0], ty + GUARD - 0.025, a[1]], [b[0], ty + GUARD - 0.025, b[1]], 0.05);
      const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5);
      for (let i = 0; i <= n; i++) kit.block(S.rail, a[0] + ((b[0] - a[0]) * i) / n, ty, a[1] + ((b[1] - a[1]) * i) / n, 0.05, GUARD - 0.02, 0.05);
    };
    rail([tp.x0 + 0.1, tp.z1 - 0.08], [tp.x1 - 0.08, tp.z1 - 0.08]);
    rail([tp.x1 - 0.08, tp.z1 - 0.08], [tp.x1 - 0.08, tp.z0 + 0.1]);
    rail([tp.x1 - 0.08, tp.z0 + 0.08], [8, tp.z0 + 0.08]);
    rail([tp.x0 + 0.08, 6], [tp.x0 + 0.08, tp.z1 - 0.08]);
  });

  // ---- Escape stair on the back: open steel, from the top storey down to the ground ----
  for (let s = 0; s < ROOF - 1; s++) {
    const { x0, z: [za, zb], width, tread, landing } = ESCAPE;
    const y0 = LEVELS[s], y1 = LEVELS[s + 1], half = (y1 - y0) / 2;
    const n = risersIn(s), riser = half / n, run = (n - 1) * tread, x1 = x0 + run, end = 8.76;
    const outer = zb - width / 2 - 0.05, inner = za + width / 2 + 0.05;
    kit.part({ layer: "envelope", kind: "Escape stair", name: `ES-${s + 1}`, storey: s, out: [0, -1], spec: `${width * 1000} mm clear, ${2 * n} risers at ${Math.round(riser * 1000)} mm` }, () => {
      const flight = (from, dir, low, z) => {
        const to = from + dir * run, high = low + (n - 1) * riser;
        for (const dz of [-1, 1]) {
          const edge = z + dz * (width / 2 + 0.025);
          kit.bar(S.rail, [from, low - 0.02, edge], [to, high - 0.02, edge], 0.05, 0.24);
          for (const h of [0.55, 1]) kit.bar(h === 1 ? S.gold : S.rail, [from, low + h, edge], [to, high + h, edge], h === 1 ? 0.045 : 0.02);
          for (let i = 0; i <= 3; i++) kit.bar(S.rail, [from + (dir * run * i) / 3, low + ((n - 1) * riser * i) / 3, edge], [from + (dir * run * i) / 3, low + ((n - 1) * riser * i) / 3 + 1, edge], 0.03);
        }
        for (let i = 0; i < n - 1; i++) kit.block(S.steel, from + dir * (i + 0.5) * tread, low + (i + 1) * riser - 0.035, z, tread + 0.02, 0.035, width);
      };
      flight(x0, 1, y0, za);
      flight(x1, -1, y0 + half, zb);
      const deck = (a, b, y, front) => {
        kit.box(S.steel, a, y - 0.05, outer, b, y, front);
        kit.box(S.rail, a, y - 0.2, outer, b, y - 0.05, outer + 0.06);
        const side = a < x0 ? a + 0.03 : b - 0.03;
        for (const h of [0.55, GUARD]) {
          const skin = h === GUARD ? S.gold : S.rail, t = h === GUARD ? 0.045 : 0.02;
          kit.bar(skin, [side, y + h, outer + 0.03], [side, y + h, front], t);
          if (a > x0) kit.bar(skin, [a, y + h, front - 0.03], [b, y + h, front - 0.03], t);
          if (a > x0) kit.bar(skin, [a, y + h, outer + 0.03], [b, y + h, outer + 0.03], t);
        }
      };
      deck(x1, end, y0 + half, inner);
      deck(x0 - landing, x0, y1, plateOf(0).z0);
      for (const x of [x0 - landing + 0.06, end - 0.06]) for (const z of [outer + 0.06, inner - 0.06]) {
        kit.block(S.rail, x, s ? y0 : 0, z, 0.14, y1 - (s ? y0 : 0) + (s === ROOF - 2 ? GUARD : 0), 0.14);
      }
      if (s === 0) kit.box(S.concreteDark, x0 - landing - 0.15, 0, outer - 0.15, end + 0.15, y0, plateOf(0).z0);
    });
  }

  // ---- "TK" on the core to the west, and on the roof edge to the street ----
  const strokes = [ // each letter in a 1 x 1.4 field
    [[0, 1.3], [1, 1.3]], [[0.5, 0], [0.5, 1.3]],
    [[1.45, 0], [1.45, 1.4]], [[1.5, 0.62], [2.3, 1.36]], [[1.68, 0.78], [2.35, 0.02]],
  ];
  const y = TOWER_TOP - 1.75;
  kit.part({ layer: "core", kind: "Sign", name: "TK", storey: ROOF }, () => {
    for (const [a, b] of strokes) kit.bar(S.lamp, [STAIR.x0 - 0.08, y + a[1], -3.7 + a[0]], [STAIR.x0 - 0.08, y + b[1], -3.7 + b[0]], 0.16, 0.2);
  });
  kit.part({ layer: "envelope", kind: "Sign", name: "TK, street side", storey: ROOF }, () => {
    const at = ([u, v]) => [p.x0 + 0.7 + u * 0.8, roof - 0.3 + v * 0.8, p.z1 + 0.07];
    for (const [a, b] of strokes) kit.bar(S.lamp, at(a), at(b), 0.16, 0.12);
  });
  // Roof access door and lightning mast on the core.
  kit.part({ layer: "services", kind: "Mast", name: "Lightning mast", storey: ROOF }, () => {
    kit.tube(S.steel, [-6.4, TOWER_TOP + 0.2, -3], [-6.4, TOWER_TOP + 5, -3], 0.07, 8, 0.03);
    kit.loft(S.beacon, [[TOWER_TOP + 4.95, 0.02, 0.02, -6.4, -3], [TOWER_TOP + 5.05, 0.12, 0.12, -6.4, -3], [TOWER_TOP + 5.2, 0.02, 0.02, -6.4, -3]], { sides: 10 });
    for (const [dx, dz] of [[0.9, 0], [-0.5, 0.8], [-0.5, -0.8]]) kit.bar(S.steel, [-6.4 + dx, TOWER_TOP + 0.2, -3 + dz], [-6.4, TOWER_TOP + 3, -3], 0.02);
  });
}
