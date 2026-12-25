// Exploded view: how far (metres) and in what order (0..1) each element moves when storeys pull apart.
// Every storey rises as one piece; walls and glass also slide out of the face they close.
import { ROOF } from "../building/plan.js";

export const STOREY_GAP = 1.9;
export const WALL_OUT = 2.8;
const STAYS = ["ground", "site"];

export const middle = ({ min, max }) => min.map((v, i) => (v + max[i]) / 2);

export function moveFor({ layer, storey, out, below }) {
  if (STAYS.includes(layer) || below) return { move: [0, 0, 0], order: 0 };
  // The top storey leads, so no floor ever runs into the one above.
  return { move: [out[0] * WALL_OUT, storey * STOREY_GAP, out[1] * WALL_OUT], order: 1 - storey / ROOF };
}

// One 0..1 slider drives every element: early ones lead, all are home at 0 and arrived at 1.
// The vertex shader in buildingMaterials.js repeats this; change both together.
export const SPREAD = 1.2;
export function stagger(amount, order) {
  const t = Math.min(Math.max(amount * (1 + SPREAD) - order * SPREAD, 0), 1);
  return t * t * (3 - 2 * t);
}
