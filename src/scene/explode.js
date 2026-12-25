// Exploded view: how far (metres) and in what order (0..1) each element moves when storeys pull apart.
// Elements come from the glb: { category, tag, min, max } in model metres, Y up.
const WALL_OUT = 5;
const COURT_OUT = 2.2; // panels facing the inner courtyard have less room
const ROOF_Y = 6; // anything resting above this belongs to the roof
const LIFT = { "02 Beam": 1.1, "07 TT slab": 2.4, "09 Topping concrete": 3.6 };
const ROOF_LIFT = { frame: 4.6, services: 6.4, roof: 8.6, other: 8.6 };

export const middle = ({ min, max }) => min.map((v, i) => (v + max[i]) / 2);

export function moveFor(element, plan) {
  const [x, , z] = middle(element);
  const [cx, , cz] = middle(plan);
  // Round the building, so panels peel off one after another; other elements go from front to back.
  const around = (Math.atan2(x - cx, z - cz) + Math.PI) / (2 * Math.PI);
  const along = Math.min(Math.max((plan.max[2] - z) / (plan.max[2] - plan.min[2]), 0), 1);

  if (element.category === "envelope" || element.category === "facade") {
    if (element.tag !== "01 Column" && element.min[1] < ROOF_Y) return { move: outward(element, plan), order: around };
  }
  const roof = element.min[1] > ROOF_Y ? ROOF_LIFT[element.category] : undefined;
  return { move: [0, roof ?? LIFT[element.tag] ?? 0, 0], order: along };
}

// A panel is thin across its face, so its thin side points out of the building.
function outward({ min, max }, plan) {
  const [cx, , cz] = middle(plan);
  const x = (min[0] + max[0]) / 2 - cx, z = (min[2] + max[2]) / 2 - cz;
  if (max[0] - min[0] < max[2] - min[2]) return [Math.sign(x) * WALL_OUT, 0, 0];
  // The building is two wings with a courtyard between them, across the middle of the plan.
  const depth = (plan.max[2] - plan.min[2]) / 2;
  return Math.abs(z) < depth / 2 ? [0, 0, -Math.sign(z) * COURT_OUT] : [0, 0, Math.sign(z) * WALL_OUT];
}

// One 0..1 slider drives every element: early ones lead, all are home at 0 and arrived at 1.
// The vertex shader in buildingMaterials.js repeats this; change both together.
export const SPREAD = 1.2;
export function stagger(amount, order) {
  const t = Math.min(Math.max(amount * (1 + SPREAD) - order * SPREAD, 0), 1);
  return t * t * (3 - 2 * t);
}
