// Collects simple shapes into one mesh per layer and material, and keeps the list of building elements.
// Plain numbers only, no three.js: the scene turns the result into geometry, the tests read it as it is.

const FACES = [ // normal, then the four corners as picks from [low, high]
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]],
  [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];
const BOX_EDGES = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const along = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

export function createKit() {
  const meshes = new Map(); // "layer|material" -> arrays
  const edges = new Map(); // layer -> flat list of line ends
  const elements = [];
  let part = null;
  let pose = { x: 0, y: 0, z: 0, c: 1, s: 0 };

  const place = ([x, y, z]) => [pose.x + x * pose.c + z * pose.s, pose.y + y, pose.z - x * pose.s + z * pose.c];
  const turn = ([x, y, z]) => [x * pose.c + z * pose.s, y, -x * pose.s + z * pose.c];
  const meshFor = (skin) => {
    const key = `${part.layer}|${skin.material}`;
    if (!meshes.has(key)) {
      meshes.set(key, { layer: part.layer, material: skin.material, position: [], normal: [], uv: [], tint: [], element: [], index: [] });
    }
    return meshes.get(key);
  };
  const put = (mesh, skin, p, n, u, v) => {
    const at = place(p), dir = turn(n), { min, max } = part;
    for (let i = 0; i < 3; i++) {
      if (at[i] < min[i]) min[i] = at[i];
      if (at[i] > max[i]) max[i] = at[i];
    }
    mesh.position.push(at[0], at[1], at[2]);
    mesh.normal.push(dir[0], dir[1], dir[2]);
    // Parts that spin or turn keep the point they turn about in their texture coordinates.
    if (skin.pivot) mesh.uv.push(pose.x, pose.z);
    else mesh.uv.push(u, v);
    mesh.tint.push(skin.rgb[0], skin.rgb[1], skin.rgb[2], skin.rough);
    mesh.element.push(elements.length - 1, skin.metal);
    return mesh.position.length / 3 - 1;
  };
  // Concrete in the part so far, for the quantity take-off.
  const pour = (skin, volume) => {
    if (skin.material === "concrete" || skin.material === "board") part.volume += volume;
  };
  const quad = (mesh, a, b, c, d) => mesh.index.push(a, b, c, a, c, d);

  const kit = {
    elements,
    meshes: () => [...meshes.values()],
    edges: () => [...edges].map(([layer, position]) => ({ layer, position })),

    // Start a new element. layer: what the page can switch, storey: what it moves with, out: [x, z]
    // direction it leaves in when the building is pulled apart. Draw inside `draw`.
    part(info, draw) {
      part = { storey: 0, out: [0, 0], volume: 0, ...info, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
      elements.push(part);
      draw?.(elements.length - 1);
      return elements.length - 1;
    },
    // Draw with a moved and turned origin (turn about the vertical, radians).
    at(x, y, z, angle, draw) {
      const before = pose;
      const [px, py, pz] = place([x, y, z]);
      const c = Math.cos(angle), s = Math.sin(angle);
      pose = { x: px, y: py, z: pz, c: before.c * c - before.s * s, s: before.s * c + before.c * s };
      draw();
      pose = before;
    },

    // Upright box between two corners. Texture runs in metres.
    box(skin, x0, y0, z0, x1, y1, z1) {
      const mesh = meshFor(skin);
      const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
      for (const [n, corners] of FACES) {
        const ids = corners.map((pick) => {
          const p = pick.map((k, i) => (k ? hi[i] : lo[i]));
          const [u, v] = n[0] ? [p[2], p[1]] : n[1] ? [p[0], p[2]] : [p[0], p[1]];
          return put(mesh, skin, p, n, u, v);
        });
        quad(mesh, ...ids);
      }
      pour(skin, (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]));
      if (part.drawn) {
        const list = edges.get(part.layer) ?? edges.set(part.layer, []).get(part.layer);
        const corner = (i) => place([i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]);
        for (const [a, b] of BOX_EDGES) list.push(...corner(a), ...corner(b));
      }
    },
    // Box by its centre on plan, its foot and its size.
    block(skin, x, y, z, w, h, d) {
      kit.box(skin, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
    },
    // Square bar from a to b, whichever way it leans.
    bar(skin, a, b, w, h = w) {
      const mesh = meshFor(skin);
      const dir = unit(sub(b, a));
      const side = unit(Math.abs(dir[1]) > 0.99 ? [1, 0, 0] : cross([0, 1, 0], dir));
      const up = cross(dir, side);
      const length = Math.hypot(...sub(b, a));
      pour(skin, w * h * length);
      const at = (end, i, j) => along(along(end, side, (i * w) / 2), up, (j * h) / 2);
      const face = (n, points, us) => quad(mesh, ...points.map((p, i) => put(mesh, skin, p, n, us[i][0], us[i][1])));
      const back = [-dir[0], -dir[1], -dir[2]];
      face(back, [at(a, 1, -1), at(a, -1, -1), at(a, -1, 1), at(a, 1, 1)], [[0, 0], [w, 0], [w, h], [0, h]]);
      face(dir, [at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1)], [[0, 0], [w, 0], [w, h], [0, h]]);
      for (const [n, p, q] of [[side, [1, -1], [1, 1]], [up, [1, 1], [-1, 1]], [side.map((v) => -v), [-1, 1], [-1, -1]], [up.map((v) => -v), [-1, -1], [1, -1]]]) {
        face(n, [at(b, ...p), at(a, ...p), at(a, ...q), at(b, ...q)], [[length, 0], [0, 0], [0, h], [length, h]]);
      }
    },
    // Round bar or pipe from a to b.
    tube(skin, a, b, r, sides = 8, r2 = r, caps = true) {
      const mesh = meshFor(skin);
      const dir = unit(sub(b, a));
      const side = unit(Math.abs(dir[1]) > 0.99 ? [1, 0, 0] : cross([0, 1, 0], dir));
      const up = cross(dir, side);
      const length = Math.hypot(...sub(b, a));
      pour(skin, Math.PI * r * r * length);
      const first = [];
      for (let i = 0; i <= sides; i++) {
        const t = (i / sides) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
        const n = [side[0] * c + up[0] * s, side[1] * c + up[1] * s, side[2] * c + up[2] * s];
        const u = t * r;
        first.push(put(mesh, skin, along(a, n, r), n, u, 0));
        put(mesh, skin, along(b, n, r2), n, u, length);
      }
      for (let i = 0; i < sides; i++) quad(mesh, first[i], first[i + 1], first[i + 1] + 1, first[i] + 1);
      if (!caps) return;
      for (const [end, n, radius, flip] of [[a, dir.map((v) => -v), r, true], [b, dir, r2, false]]) {
        if (radius < 0.01) continue;
        const hub = put(mesh, skin, end, n, 0, 0);
        const rim = [];
        for (let i = 0; i < sides; i++) {
          const t = (i / sides) * 2 * Math.PI, c = Math.cos(t) * radius, s = Math.sin(t) * radius;
          rim.push(put(mesh, skin, along(along(end, side, c), up, s), n, c, s));
        }
        rim.forEach((id, i) => {
          const next = rim[(i + 1) % sides];
          if (flip) mesh.index.push(hub, next, id);
          else mesh.index.push(hub, id, next);
        });
      }
    },
    // Smooth body through a stack of rounded rectangles: [height, half width, half depth, x, z].
    // soft: 2 is an ellipse, higher is boxier. lie: the stack runs along x instead of up (a car, say).
    loft(skin, rings, { soft = 2, sides = 16, lie = false } = {}) {
      const mesh = meshFor(skin);
      const swap = ([x, y, z]) => (lie ? [y, z, x] : [x, y, z]);
      const point = ([y, w, d, x = 0, z = 0], i) => {
        const t = (i / sides) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
        return [x + w * Math.sign(c) * Math.abs(c) ** (2 / soft), y, z - d * Math.sign(s) * Math.abs(s) ** (2 / soft)];
      };
      const rows = rings.map((ring, r) => {
        const below = rings[Math.max(r - 1, 0)], above = rings[Math.min(r + 1, rings.length - 1)];
        return Array.from({ length: sides }, (_, i) => {
          const p = point(ring, i);
          const flow = sub(point(above, i), point(below, i));
          let n = cross(sub(point(ring, i + 0.5), point(ring, i - 0.5)), flow);
          if (Math.hypot(...n) < 1e-9) n = [0, r ? 1 : -1, 0];
          return put(mesh, skin, swap(p), swap(unit(n)), p[0], p[1]);
        });
      });
      for (let r = 0; r + 1 < rows.length; r++) {
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides;
          quad(mesh, rows[r][i], rows[r][j], rows[r + 1][j], rows[r + 1][i]);
        }
      }
      for (const [ring, sign] of [[rings[0], -1], [rings.at(-1), 1]]) {
        if (ring[1] < 0.004) continue;
        const n = swap([0, sign, 0]);
        const hub = put(mesh, skin, swap([ring[3] ?? 0, ring[0], ring[4] ?? 0]), n, 0, 0);
        const rim = Array.from({ length: sides }, (_, i) => put(mesh, skin, swap(point(ring, i)), n, 0, 0));
        rim.forEach((id, i) => {
          const next = rim[(i + 1) % sides];
          if (sign > 0) mesh.index.push(hub, id, next);
          else mesh.index.push(hub, next, id);
        });
      }
    },
    // Flat face through four corners (counter-clockwise seen from its front), with a full 0..1 picture
    // or the given corner coordinates.
    sheet(skin, corners, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const mesh = meshFor(skin);
      const n = unit(cross(sub(corners[1], corners[0]), sub(corners[3], corners[0])));
      quad(mesh, ...corners.map((p, i) => put(mesh, skin, p, n, uvs[i][0], uvs[i][1])));
    },
  };
  return kit;
}

// The parts of `area` left when `holes` are cut out: a few plain rectangles { x0, x1, z0, z1 }.
export function cutOut(area, holes) {
  const xs = [...new Set([area.x0, area.x1, ...holes.flatMap((h) => [h.x0, h.x1])])]
    .filter((x) => x >= area.x0 && x <= area.x1).sort((a, b) => a - b);
  const strips = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const [x0, x1] = [xs[i], xs[i + 1]], mid = (x0 + x1) / 2;
    let z = area.z0;
    for (const hole of holes.filter((h) => h.x0 < mid && h.x1 > mid).sort((a, b) => a.z0 - b.z0)) {
      if (hole.z0 > z) strips.push({ x0, x1, z0: z, z1: Math.min(hole.z0, area.z1) });
      z = Math.max(z, hole.z1);
    }
    if (z < area.z1) strips.push({ x0, x1, z0: z, z1: area.z1 });
  }
  return strips;
}
