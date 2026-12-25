// Reinforcement for every member the structure lists, as straight bar lengths, and what it all adds up to.
// Preliminary design only: tests/design.test.js checks these sizes for gravity load and minimum detailing.
// Bars stop at net lengths; laps, hooks and chairs are left out.

// main / top / bottom: [count, bar mm] for beams and columns, [bar mm, spacing m] for flat members.
// close: tie spacing within `reach` of each end; open: spacing in between.
export const STEEL = {
  columnLow: { main: [12, 25], tie: 10, close: 0.1, open: 0.2, reach: 0.6, cover: 0.04 },
  columnHigh: { main: [12, 20], tie: 10, close: 0.1, open: 0.2, reach: 0.6, cover: 0.04 },
  beam: { bottom: [4, 20], top: [4, 20], tie: 10, close: 0.125, open: 0.2, reach: 1.2, cover: 0.04 },
  cantilever: { bottom: [3, 20], top: [4, 25], tie: 10, close: 0.125, open: 0.125, reach: 1.2, cover: 0.04 },
  slab: { bottom: [12, 0.2], top: [12, 0.2], cover: 0.025 },
  wall: { face: [12, 0.2], trim: 16, cover: 0.03 },
  cap: { bottom: [20, 0.15], top: [16, 0.2], cover: 0.075 },
  mat: { bottom: [25, 0.2], top: [20, 0.2], cover: 0.075 },
  pile: { main: [8, 20], tie: 9, close: 0.1, open: 0.2, reach: 1, cover: 0.04 },
  strut: { main: [10, 25], tie: 10, open: 0.2, cover: 0.045 },
  culvert: { face: [16, 0.2], long: [12, 0.25], cover: 0.04 },
  flight: { main: [12, 0.15], across: [10, 0.2], cover: 0.025 },
};

const db = (d) => `${d === 9 ? "RB" : "DB"}${d}`; // 9 mm only comes as plain round bar
const at = (metres) => `@${Math.round(metres * 1000)}`;
const group = ([n, d]) => `${n}-${db(d)}`;
const mesh = ([d, s]) => `${db(d)}${at(s)}`;
const ties = (m) => `${db(m.tie)}${at(m.close)} at the ends, ${at(m.open)} between`;
export const specOf = (type) => {
  const m = STEEL[type];
  if (type === "beam") return `${group(m.top)} top, ${group(m.bottom)} bottom, stirrups ${ties(m)}`;
  if (type === "cantilever") return `${group(m.top)} top, ${group(m.bottom)} bottom, stirrups ${db(m.tie)}${at(m.close)}`;
  if (type === "slab") return `${mesh(m.bottom)} both ways, top and bottom`;
  if (type === "cap" || type === "mat") return `${mesh(m.bottom)} bottom, ${mesh(m.top)} top, both ways`;
  if (type === "wall") return `${mesh(m.face)} both ways, each face`;
  if (type === "culvert") return `${mesh(m.face)} each face, ${mesh(m.long)} lengthwise`;
  if (type === "flight") return `${mesh(m.main)}, ${mesh(m.across)} across`;
  if (type === "strut") return `${group(m.main)}, ties ${db(m.tie)}${at(m.open)}`;
  return `${group(m.main)}, ties ${ties(m)}`;
};

const steps = (from, to, spacing) => {
  const n = Math.max(Math.ceil((to - from) / spacing - 1e-6), 1);
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};
// Tie positions along a member: close together near both ends, wider in the middle.
export function tiePositions(from, to, { close, open, reach }) {
  if (close === open || to - from <= 2 * reach) return steps(from, to, close);
  return [...steps(from, from + reach, close), ...steps(from + reach, to - reach, open).slice(1, -1), ...steps(to - reach, to, close)];
}
// The pieces of [from, to] left between gaps [a, b].
const around = (from, to, gaps) => {
  const out = [];
  let start = from;
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (a > start) out.push([start, Math.min(a, to)]);
    start = Math.max(start, b);
  }
  if (to > start) out.push([start, to]);
  return out;
};
const spread = (count, half) => Array.from({ length: count }, (_, i) => -half + (2 * half * i) / (count - 1));

// How the bars of one member lie. `bar(from, to, mm)` adds one straight length.
const LAY = {
  upright(m, steel, bar, loop) {
    const [count, d] = steel.main, side = count / 4 + 1; // bars along each face, corners included
    const h = m.b / 2 - steel.cover, inner = h - steel.tie / 1000 - d / 2000;
    const spots = spread(side, inner);
    for (const dx of spots) for (const dz of spots) {
      if (Math.abs(dx) < inner - 1e-9 && Math.abs(dz) < inner - 1e-9) continue; // round the edge only
      bar([m.x + dx, m.y0, m.z + dz], [m.x + dx, m.y1, m.z + dz], d);
    }
    for (const y of tiePositions(m.y0 + 0.05, m.y1 - 0.05, steel)) {
      loop([[m.x - h, y, m.z - h], [m.x + h, y, m.z - h], [m.x + h, y, m.z + h], [m.x - h, y, m.z + h]], steel.tie);
      if (side < 4) continue;
      for (const t of spots.slice(1, -1)) { // cross ties hold the bars between the corners
        bar([m.x + t, y, m.z - h], [m.x + t, y, m.z + h], steel.tie);
        bar([m.x - h, y, m.z + t], [m.x + h, y, m.z + t], steel.tie);
      }
    }
  },
  beam(m, steel, bar, loop) {
    const alongX = m.from[1] === m.to[1];
    const spot = (t, side, y) => (alongX ? [t, y, m.from[1] + side] : [m.from[0] + side, y, t]);
    const [t0, t1] = alongX ? [m.from[0], m.to[0]] : [m.from[1], m.to[1]];
    const h = m.b / 2 - steel.cover, low = m.y0 + steel.cover, high = m.y1 - steel.cover;
    for (const [[count, d], level, back] of [[steel.bottom, low, 0.3], [steel.top, high, m.back ?? 0.3]]) {
      const inset = steel.tie / 1000 + d / 2000, y = level === low ? low + inset : high - inset;
      const past = m.back ? -0.04 : 0.3; // into the support, or up to the free end of a cantilever
      for (const side of spread(count, h - inset)) bar(spot(t0 - back, side, y), spot(t1 + past, side, y), d);
    }
    for (const t of tiePositions(t0 + 0.05, t1 - 0.05, steel)) loop([spot(t, -h, low), spot(t, h, low), spot(t, h, high), spot(t, -h, high)], steel.tie);
  },
  flat(m, steel, bar) {
    for (const r of m.rects ?? [m]) {
      for (const [[d, spacing], up] of [[steel.bottom, 1], [steel.top, -1]]) {
        const c = steel.cover, y = up > 0 ? m.y0 + c + d / 2000 : m.y1 - c - d / 2000;
        if (r.x1 - r.x0 < 2.5 * c || r.z1 - r.z0 < 2.5 * c) continue;
        for (const z of steps(r.z0 + c, r.z1 - c, spacing)) bar([r.x0 + c, y, z], [r.x1 - c, y, z], d);
        for (const x of steps(r.x0 + c, r.x1 - c, spacing)) bar([x, y + (up * d) / 1000, r.z0 + c], [x, y + (up * d) / 1000, r.z1 - c], d);
      }
    }
  },
  wall(m, steel, bar) {
    const c = steel.cover, [d, spacing] = steel.face;
    const spot = (t, y, side) => (m.axis === "x" ? [t, y, m.at + side] : [m.at + side, y, t]);
    const foot = m.y0, holes = (m.openings ?? []).map(([a, b, sill, head]) => ({ a: a - c, b: b + c, low: foot + sill - c, high: foot + head + c }));
    for (const side of [-1, 1]) {
      const s = side * (m.thick / 2 - c), inside = s - (side * d) / 1000;
      for (const t of steps(m.from + c, m.to - c, spacing)) {
        const gaps = holes.filter((h) => t > h.a && t < h.b).map((h) => [h.low, h.high]);
        for (const [y0, y1] of around(foot, m.y1, gaps)) bar(spot(t, y0, s), spot(t, y1, s), d);
      }
      for (const y of steps(foot + 0.1, m.y1 - 0.1, spacing)) {
        const gaps = holes.filter((h) => y > h.low && y < h.high).map((h) => [h.a, h.b]);
        for (const [t0, t1] of around(m.from + c, m.to - c, gaps)) bar(spot(t0, y, inside), spot(t1, y, inside), d);
      }
      for (const h of holes) { // trimmers round every opening, carried past its corners
        for (const t of [h.a, h.b]) bar(spot(t, Math.max(h.low - 0.6, foot), inside), spot(t, Math.min(h.high + 0.6, m.y1 - c), inside), steel.trim);
        for (const y of [h.low, h.high]) if (y > foot) bar(spot(Math.max(h.a - 0.6, m.from + c), y, s), spot(Math.min(h.b + 0.6, m.to - c), y, s), steel.trim);
      }
    }
  },
  culvert(m, steel, bar, loop) {
    const c = steel.cover;
    for (const inset of [c, m.t - c]) {
      const corners = [[m.y0 + inset, m.z0 + inset], [m.y0 + inset, m.z1 - inset], [m.y1 - inset, m.z1 - inset], [m.y1 - inset, m.z0 + inset]];
      for (const x of steps(m.x0 + 0.05, m.x1 - 0.05, steel.face[1])) loop(corners.map(([y, z]) => [x, y, z]), steel.face[0]);
      corners.forEach(([y, z], i) => {
        const [y2, z2] = corners[(i + 1) % 4];
        for (const k of steps(0, 1, steel.long[1] / Math.hypot(y2 - y, z2 - z)).slice(0, -1)) {
          const p = [y + (y2 - y) * k, z + (z2 - z) * k];
          bar([m.x0 + c, ...p], [m.x1 - c, ...p], steel.long[0]);
        }
      });
    }
  },
  strut(m, steel, bar, loop) {
    const [count, d] = steel.main, r = m.r - steel.cover, inner = r - steel.tie / 1000 - d / 2000;
    const length = Math.hypot(...m.b.map((v, i) => v - m.a[i]));
    const spot = (t, turn, radius) => [m.a[0] + (m.b[0] - m.a[0]) * t + Math.cos(turn) * radius, m.a[1] + (m.b[1] - m.a[1]) * t, m.a[2] + Math.sin(turn) * radius];
    for (let i = 0; i < count; i++) bar(spot(0, (i * 2 * Math.PI) / count, inner), spot(1, (i * 2 * Math.PI) / count, inner), d);
    for (const t of steps(0.01, 0.99, steel.open / length)) loop(Array.from({ length: 10 }, (_, i) => spot(t, (i / 5) * Math.PI, r)), steel.tie);
  },
  flight(m, steel, bar, loop, waist = 0.15) {
    const c = steel.cover, [y0, z0] = m.a, [y1, z1] = m.b;
    const slope = Math.hypot(y1 - y0, z1 - z0), drop = (waist - c) * (slope / Math.abs(z1 - z0));
    for (const x of steps(m.x0 + c, m.x1 - c, steel.main[1])) bar([x, y0 - drop, z0], [x, y1 - drop, z1], steel.main[0]);
    for (const k of steps(0, 1, steel.across[1] / slope)) {
      const y = y0 + (y1 - y0) * k - drop + 0.012, z = z0 + (z1 - z0) * k;
      bar([m.x0 + c, y, z], [m.x1 - c, y, z], steel.across[0]);
    }
  },
};
const HOW = { columnLow: "upright", columnHigh: "upright", pile: "upright", cantilever: "beam", slab: "flat", cap: "flat", mat: "flat" };

// Returns [{ id, a, b, d }]: element, both ends (metres) and diameter (mm).
export function barsOf(members) {
  const bars = [];
  for (const m of members) {
    const bar = (a, b, d) => bars.push({ id: m.id, a, b, d });
    const loop = (points, d) => points.forEach((p, i) => bar(p, points[(i + 1) % points.length], d));
    LAY[HOW[m.type] ?? m.type](m, STEEL[m.type], bar, loop);
  }
  return bars;
}

export const kilosPerMetre = (d) => (d * d) / 162.2; // steel at 7,850 kg/m³

// Adds { steel (kg), spec } to each reinforced element and totals the building.
export function takeOff(elements, members, bars) {
  const total = { concrete: 0, steel: 0, bars: bars.length };
  for (const m of members) elements[m.id].spec = specOf(m.type);
  for (const { id, a, b, d } of bars) {
    const kilos = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * kilosPerMetre(d);
    elements[id].steel = (elements[id].steel ?? 0) + kilos;
    total.steel += kilos;
  }
  for (const id of new Set(members.map((m) => m.id))) total.concrete += elements[id].volume;
  return total;
}
