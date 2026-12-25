// Surface detail as raw pictures: red = how light, green = height, blue = roughness. Each repeats
// seamlessly over `metres`. Made in the worker, so the page never waits for them.
const SIZE = 512;

const random = (seed) => {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
};
// Smooth noise that repeats after `cells` in each direction, as one value for every pixel. Worked out
// row by row: many times faster than asking for one point at a time.
function noise(cellsX, cellsY, seed) {
  const next = random(seed), grid = Float32Array.from({ length: cellsX * cellsY }, next);
  const ease = (t) => t * t * (3 - 2 * t);
  const field = new Float32Array(SIZE * SIZE), row = new Float32Array(cellsX);
  const cell = Uint16Array.from({ length: SIZE }, (_, x) => Math.floor((x / SIZE) * cellsX));
  const part = Float32Array.from({ length: SIZE }, (_, x) => ease((x / SIZE) * cellsX - cell[x]));
  for (let y = 0, i = 0; y < SIZE; y++) {
    const at = (y / SIZE) * cellsY, y0 = Math.floor(at), fy = ease(at - y0), a = y0 * cellsX, b = ((y0 + 1) % cellsY) * cellsX;
    for (let c = 0; c < cellsX; c++) row[c] = grid[a + c] + (grid[b + c] - grid[a + c]) * fy;
    for (let x = 0; x < SIZE; x++, i++) {
      const c = cell[x], left = row[c];
      field[i] = left + (row[c + 1 === cellsX ? 0 : c + 1] - left) * part[x];
    }
  }
  return field;
}
const layered = (cells, seed, octaves = 4) => {
  const parts = Array.from({ length: octaves }, (_, i) => noise(cells << i, cells << i, seed + i * 13));
  const total = parts.reduce((sum, _, i) => sum + 0.5 ** i, 0);
  return parts[0].map((_, i) => {
    let sum = 0;
    for (let n = 0; n < octaves; n++) sum += parts[n][i] * 0.5 ** n;
    return sum / total;
  });
};
const joint = (t, width) => Math.min(Math.min(t, 1 - t) / width, 1); // 0 in the joint, 1 on the face
const between = (x) => Math.min(Math.max(x, 0), 1);

const MAKE = {
  concrete: [2.4, () => {
    const cloud = layered(4, 7), fine = layered(64, 91, 2), pores = noise(120, 120, 5);
    return (u, v, i) => {
      const hole = between((pores[i] - 0.9) * 14);
      return [0.36 + cloud[i] * 0.3 + fine[i] * 0.14 - hole * 0.22, 0.6 + fine[i] * 0.25 - hole * 0.6, 0.5 + cloud[i] * 0.35];
    };
  }],
  board: [2.4, () => { // boards 150 mm wide, the grain pressed into the concrete
    const cloud = layered(3, 17), grain = noise(8, 256, 23), next = random(3), shade = Array.from({ length: 16 }, next), ends = Array.from({ length: 16 }, next);
    return (u, v, i) => {
      const row = Math.floor(v * 16) % 16, across = joint(v * 16 - Math.floor(v * 16), 0.05), end = joint((u + ends[row]) % 1, 0.004);
      const face = Math.min(across, end);
      return [0.3 + cloud[i] * 0.22 + shade[row] * 0.12 + grain[i] * 0.1 - (1 - face) * 0.2, shade[row] * 0.35 + grain[i] * 0.3 + face * 0.3, 0.6 + cloud[i] * 0.3];
    };
  }],
  tile: [1.2, () => { // 600 x 300 tiles
    const cloud = layered(6, 31), fleck = noise(90, 90, 8), next = random(9), shade = Array.from({ length: 8 }, next);
    return (u, v, i) => {
      const face = Math.min(joint((u * 2) % 1, 0.006), joint((v * 4) % 1, 0.012));
      const id = Math.floor(u * 2) + Math.floor(v * 4) * 2;
      return [0.46 + shade[id] * 0.06 + (cloud[i] - 0.5) * 0.08 + between((fleck[i] - 0.72) * 3) * 0.08 - (1 - face) * 0.26, face, 0.35 + (1 - face) * 0.6];
    };
  }],
  timber: [1.2, () => { // boards 120 mm wide
    const wave = noise(4, 40, 12), grain = noise(10, 256, 77), next = random(41), shade = Array.from({ length: 10 }, next), ends = Array.from({ length: 10 }, next);
    return (u, v, i) => {
      const row = Math.floor(v * 10) % 10, face = Math.min(joint(v * 10 - Math.floor(v * 10), 0.04), joint((u + ends[row]) % 1, 0.004));
      const ring = 0.5 + 0.5 * Math.sin((v * 260 + wave[i] * 16) * 1.1);
      return [0.3 + shade[row] * 0.24 + ring * 0.08 + grain[i] * 0.12 - (1 - face) * 0.25, face * 0.7 + grain[i] * 0.3, 0.55 + grain[i] * 0.3];
    };
  }],
  paving: [1.6, () => { // 400 x 200 pavers in running bond
    const cloud = layered(5, 51), sand = noise(200, 200, 14), next = random(27), shade = Array.from({ length: 64 }, next);
    return (u, v, i) => {
      const row = Math.floor(v * 8) % 8, x = (u * 4 + (row % 2) * 0.5) % 4;
      const face = Math.min(joint(x % 1, 0.012), joint((v * 8) % 1, 0.024));
      return [0.34 + shade[row * 8 + Math.floor(x)] * 0.16 + cloud[i] * 0.12 + sand[i] * 0.08 - (1 - face) * 0.22, face * 0.8 + sand[i] * 0.2, 0.7 + cloud[i] * 0.2];
    };
  }],
  asphalt: [2, () => {
    const stone = noise(180, 180, 61), cloud = layered(3, 71);
    return (u, v, i) => [0.28 + stone[i] * 0.32 + cloud[i] * 0.14, stone[i], 0.75 + stone[i] * 0.2];
  }],
  grass: [3, () => {
    const blade = noise(256, 256, 81), patch = layered(5, 83);
    return (u, v, i) => [0.16 + blade[i] * 0.4 + patch[i] * 0.26, blade[i], 0.9];
  }],
};

export function makeSurfaces() {
  return Object.entries(MAKE).map(([name, [metres, make]]) => {
    const at = make(), data = new Uint8Array(SIZE * SIZE * 4);
    for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i += 4) {
      const [light, height, rough] = at(x / SIZE, y / SIZE, i / 4);
      data[i] = between(light) * 255;
      data[i + 1] = between(height) * 255;
      data[i + 2] = between(rough) * 255;
      data[i + 3] = 255;
    }
    return { name, metres, size: SIZE, data };
  });
}
