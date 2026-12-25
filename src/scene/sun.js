// Daylight for an hour of the day (0..24): a simple tropical sun path, 06:00 to 18:00, high at noon.
// Art direction, not a solar study. +X is where the sun rises.
const smooth = (from, to, x) => {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const NOON = [1, 0.95, 0.86];
const LOW = [1, 0.56, 0.24]; // sunrise and sunset
const DAY_SKY = [0.86, 0.91, 1];
const NIGHT_SKY = [0.34, 0.44, 0.72];

export function lightAt(hour) {
  const angle = ((hour - 6) / 12) * Math.PI; // 0 sunrise, PI/2 noon, PI sunset
  const height = Math.sin(angle);
  const day = smooth(-0.12, 0.35, height);
  // Below the horizon the lamp stays just above it: shadows keep a direction while the sun fades out.
  const raised = Math.max(height, 0.16);
  const flat = Math.sqrt(1 - Math.min(raised * raised, 0.98));
  const across = Math.max(Math.min(Math.cos(angle) * 1.6, 1), -1);
  const x = across * flat, z = Math.sqrt(Math.max(flat * flat - x * x, 0)) * 0.6 + 0.18;
  const length = Math.hypot(x, raised, z);
  return {
    direction: [x / length, raised / length, z / length],
    sun: 2.7 * smooth(-0.1, 0.3, height),
    sunColor: mix(LOW, NOON, smooth(0.05, 0.6, height)),
    sky: 0.3 + 0.35 * day,
    skyColor: mix(NIGHT_SKY, DAY_SKY, day),
    lamps: 1 - smooth(-0.05, 0.28, height),
    day,
  };
}

export function clock(hour) {
  const minutes = Math.round(hour * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
