// The walk through the building, as a camera path in model metres. Each point: where the eye is, what it
// looks at, how many seconds it takes to get there, and the room it is in from there on, with one
// thing to notice in it.
import { ATRIUM, LEVELS } from "./plan.js";

const EYE = 1.65;
const on = (storey) => LEVELS[storey - 1] + EYE;
const mid = { x: (ATRIUM.x0 + ATRIUM.x1) / 2, z: (ATRIUM.z0 + ATRIUM.z1) / 2 };

export const TOUR = [
  { at: [7.5, 3.6, 19.5], look: [0, 8, 4], secs: 0, room: "Street", note: "A box culvert, a water main and cable ducts run under this road." },
  { at: [-0.42, 2.7, 12.2], look: [0, 4.4, 5], secs: 4, room: "Forecourt", note: "Raking columns carry the two storeys pushed out overhead." },
  { at: [-0.42, 2.6, 9.6], look: [0, 3, 3], secs: 2 }, // over the heads of whoever passes, then in on the left
  { at: [-0.42, on(1), 7.6], look: [0, 2.2, 3], secs: 2 },
  { at: [-0.42, on(1), 5.4], look: [0.4, 1.7, 1], secs: 2, room: "Lobby", note: "The building again, at 1:25." },
  { at: [-1.7, on(1), 3.9], look: [0.15, 1.35, 2.5], secs: 3 },
  { at: [-1.5, on(1), 0.6], look: [0.3, 1.6, -2.2], secs: 3 },
  { at: [0.2, on(1), -0.9], look: [0.1, 1.5, -3], secs: 2 },
  { at: [0.2, on(1), -2.35], look: [0.1, 1.2, -4.6], secs: 2, room: "Washroom", note: "Toilets counted to Ministerial Regulation No. 63." },
  { at: [0.3, on(1), -3], look: [0.28, 0.6, -5.3], secs: 2 },
  { at: [0.25, on(1), -2.85], look: [-1.5, 1, -2.9], secs: 2.5 },
  { at: [0.2, on(1), -2.35], look: [0.3, 1.8, 0], secs: 2.5 },
  { at: [0.3, on(1) + 0.3, -0.3], look: [mid.x, 6, 3.4], secs: 2.5, room: "Atrium", note: "One void through five floors, with vents open at the top." },
  { at: [mid.x, 3.9, 1.5], look: [1.4, 7.6, 4.2], secs: 3 },
  { at: [mid.x, on(2), 2.2], look: [5.4, LEVELS[1] + 1, 2.6], secs: 3, room: "Storey 2, open office", note: "Sprinklers, cooling and cable tray hang under the bare slab." },
  { at: [mid.x, 8.1, 2.5], look: [2, 9.4, 1.2], secs: 3 },
  { at: [mid.x - 0.2, on(3), 2.7], look: [-5.6, LEVELS[2] + 0.9, 2.2], secs: 3, room: "Storey 3, materials lab", note: "Concrete cylinders go from the curing tank to the press." },
  { at: [mid.x, 11.6, 3], look: [2.6, 13, 4.6], secs: 3 },
  { at: [1.2, on(4) + 0.1, 4.95], look: [6, LEVELS[3] + 1.2, 4.4], secs: 3, room: "Storey 4, project control room", note: "Schedule, S-curve and cost on one wall." },
  { at: [3.7, on(4), 4.95], look: [8.9, LEVELS[3] + 1.35, 3.2], secs: 3 },
  { at: [4.5, on(4), 5.3], look: [8.9, LEVELS[3] + 1.3, 3], secs: 2.5 },
  { at: [2.2, on(4), 4.95], look: [-2, 14.2, 3.4], secs: 3 },
  { at: [mid.x, 14.6, 3.4], look: [-2.6, 16.2, 3.2], secs: 3 },
  { at: [mid.x, on(5), 2.7], look: [-5.6, LEVELS[4] + 0.9, 3.6], secs: 3, room: "Storey 5, design studio", note: "Drawings, models and the plotter." },
  { at: [mid.x, 18.6, 2.4], look: [2.8, 19.8, 2.4], secs: 3 },
  { at: [mid.x, on(6), 2.5], look: [6, LEVELS[5] + 1, 2.6], secs: 3, room: "Storey 6, boardroom", note: "The roof of the storeys below is its terrace." },
  { at: [0, 22, 2.55], look: [0.4, 25, 1.5], secs: 3 },
  { at: [0, 24.3, 2.6], look: [4.8, 23, -3], secs: 3, room: "Roof", note: "Chillers, solar panels facing south, lightning mast." },
  { at: [-1.5, 25.8, 5.6], look: [4, 22.8, -1.5], secs: 3 },
  { at: [-7, 27, 15], look: [0, 20, 1], secs: 4, room: "Back outside", note: "Drag to look round, or start again." },
  { at: [-20, 17, 26], look: [0, 11, 0], secs: 5 },
];

const spline = (p0, p1, p2, p3, t) => p1.map((_, i) => {
  // Finite-difference tangents, softened so the eye never swings past a waypoint.
  const m1 = (p2[i] - p0[i]) * 0.35, m2 = (p3[i] - p1[i]) * 0.35, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[i] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[i] + (t3 - t2) * m2;
});

export function createTour(points) {
  const ends = points.reduce((list, { secs }) => [...list, (list.at(-1) ?? 0) + secs], []);
  const seconds = ends.at(-1);
  let here;
  const rooms = points.map((p) => (here = p.room ? p : here));
  const leg = (t) => {
    const time = Math.min(Math.max(t, 0), 1) * seconds;
    const i = Math.max(Math.min(ends.findIndex((end) => end > time), points.length - 1), 0) || points.length - 1;
    return { i, k: Math.min((time - ends[i - 1]) / (ends[i] - ends[i - 1]), 1) };
  };
  return {
    seconds,
    // Rooms along the way, each with where it begins (0..1).
    rooms: points.flatMap((p, i) => (p.room ? [{ room: p.room, note: p.note, from: ends[i] / seconds }] : [])),
    at(t) {
      const { i, k } = leg(t);
      const pick = (key) => spline(points[Math.max(i - 2, 0)][key], points[i - 1][key], points[i][key], points[Math.min(i + 1, points.length - 1)][key], k);
      return { eye: pick("at"), look: pick("look"), room: rooms[k > 0.5 ? i : i - 1].room };
    },
  };
}
