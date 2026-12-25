import { TOP } from "../building/plan.js";

// Scroll stops: what the 3D stage shows when a [data-stop] element is centred on screen, in page order.
// Their middles must follow each other down the page: a section and the blocks inside it cannot both have one.
//   face       which side of the building the camera looks at (radians, 0 = the front, +Z)
//   elevation  camera height (radians); distance in units of the model radius
//   aim        how far above the building the camera looks (model radii): pushes it down the screen
//   rise       how far the whole view moves up (model radii); below zero it goes to the foundations
//   side       how far it moves to the right (model radii)
//   turn       whole turns of the building so far: it goes round once on the way to the BIM section
//   time       hour of the day: the page runs from first light to lights-on, one day on site
//   cut        0..1 outer walls peeled off; explode 0..1 storeys pulled apart
//   xray       0..1 how much of the building shows its reinforcement
//   slice      height (metres) everything above is cut off at; TOP leaves the building whole
//   aside      0..1 the model makes room for the text: to the right on wide screens, up on phones
const stop = (own) => ({ aside: 0, aim: 0, rise: 0, side: 0, cut: 0, explode: 0, xray: 0, slice: TOP, ...own });
export const STOPS = {
  top: stop({ face: 0.62, elevation: 0.1, distance: 2.7, aim: 0.02, turn: 0, time: 5.75 }), // low enough to read the name above it
  career: stop({ aside: 1, face: 0.5, elevation: 0.2, distance: 2.6, turn: 0.08, time: 6.4 }),
  "exp-1": stop({ aside: 1, face: 0.3, elevation: 0.26, distance: 2.6, turn: 0.16, time: 7 }),
  "exp-2": stop({ aside: 1, face: 0, elevation: 0.3, distance: 2.6, turn: 0.22, time: 7.6 }),
  "exp-3": stop({ aside: 1, face: -0.35, elevation: 0.32, distance: 2.6, turn: 0.28, time: 8.2 }),
  "exp-4": stop({ aside: 1, face: -0.7, elevation: 0.34, distance: 2.6, turn: 0.34, time: 8.8 }),
  "exp-5": stop({ aside: 1, face: -1, elevation: 0.36, distance: 2.6, turn: 0.4, time: 9.4 }),
  projects: stop({ aside: 1, face: -0.9, elevation: 0.45, distance: 2.5, turn: 0.46, time: 10, cut: 0.35 }),
  // Each project gets the part of the building closest to it: the control room, the piles, the cable
  // ducts, the box culvert.
  "proj-1": stop({ aside: 1, face: -0.6, elevation: 0.62, distance: 1.4, side: 0.36, turn: 0.52, time: 10.5, slice: 14.4 }),
  "proj-2": stop({ aside: 1, face: -1.35, elevation: 0.12, distance: 2.4, rise: -0.95, turn: 0.6, time: 11.2, xray: 1 }),
  "proj-3": stop({ aside: 1, face: -0.35, elevation: 0.32, distance: 1.45, rise: -0.8, turn: 0.68, time: 12, xray: 1 }),
  "proj-4": stop({ aside: 1, face: -1, elevation: 0.24, distance: 1.7, rise: -0.85, side: 0.7, turn: 0.76, time: 12.8, xray: 1 }),
  expertise: stop({ aside: 1, face: 0.6, elevation: 0.3, distance: 2.5, turn: 0.88, time: 13.8, xray: 0.5 }),
  showcase: stop({ face: 0.62, elevation: 0.3, distance: 3.4, aim: 0.18, turn: 1, time: 15.2, explode: 0.5 }),
  lessons: stop({ face: 0.3, elevation: 0.75, distance: 2.5, turn: 1.12, time: 17 }),
  contact: stop({ face: 0.62, elevation: 0.14, distance: 2.3, turn: 1.25, time: 18.7 }),
};

export const stopFor = (id) => STOPS[id] ?? STOPS.top;

export function blendStops(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return Object.fromEntries(Object.keys(a).map((key) => [key, a[key] + (b[key] - a[key]) * t]));
}

// Where that puts the camera in the (still) world: the building turns, the camera goes with it.
export const orbitOfStop = ({ face, turn, elevation, distance, aim, rise, side }) => ({
  azimuth: face + turn * 2 * Math.PI,
  elevation,
  distance,
  aim,
  rise,
  side,
});
