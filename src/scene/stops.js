// Scroll stops: what the 3D stage shows when a [data-stop] element is centred on screen, in page order.
//   face       which side of the building the camera looks at (radians, 0 = the front, +Z)
//   elevation  camera height (radians); distance in units of the model radius
//   aim        how far above the building the camera looks (model radii): pushes it down the screen
//   turn       whole turns of the building so far: it goes round once on the way to the BIM section
//   time       hour of the day: the page runs from first light to lights-on, one day on site
//   cut        0..1 wall panels peeled off; explode 0..1 storeys pulled apart
export const STOPS = {
  top: { face: 0.62, elevation: 0.15, distance: 1.95, aim: -0.17, turn: 0, time: 5.6, cut: 0, explode: 0 },
  career: { face: 0.5, elevation: 0.24, distance: 2.35, aim: 0, turn: 0.1, time: 6.6, cut: 0, explode: 0 },
  "exp-1": { face: 0.3, elevation: 0.3, distance: 2.45, aim: 0, turn: 0.16, time: 7, cut: 0, explode: 0 },
  "exp-2": { face: 0, elevation: 0.34, distance: 2.5, aim: 0, turn: 0.22, time: 7.6, cut: 0, explode: 0 },
  "exp-3": { face: -0.35, elevation: 0.36, distance: 2.5, aim: 0, turn: 0.28, time: 8.2, cut: 0, explode: 0 },
  "exp-4": { face: -0.7, elevation: 0.38, distance: 2.5, aim: 0, turn: 0.34, time: 8.8, cut: 0, explode: 0 },
  "exp-5": { face: -1, elevation: 0.4, distance: 2.5, aim: 0, turn: 0.4, time: 9.4, cut: 0, explode: 0 },
  projects: { face: -0.9, elevation: 0.5, distance: 2.4, aim: 0, turn: 0.46, time: 10, cut: 0.35, explode: 0 },
  "proj-1": { face: -0.7, elevation: 0.55, distance: 2.3, aim: 0, turn: 0.52, time: 10.5, cut: 1, explode: 0 },
  "proj-2": { face: -0.35, elevation: 0.16, distance: 2.1, aim: 0, turn: 0.6, time: 11.2, cut: 1, explode: 0 },
  "proj-3": { face: 0.2, elevation: 0.3, distance: 2.15, aim: 0, turn: 0.68, time: 12, cut: 1, explode: 0 },
  "proj-4": { face: 0.7, elevation: 0.45, distance: 2.2, aim: 0, turn: 0.76, time: 12.8, cut: 1, explode: 0 },
  expertise: { face: 0.6, elevation: 0.5, distance: 2.4, aim: 0, turn: 0.88, time: 13.8, cut: 1, explode: 0 },
  showcase: { face: 0.62, elevation: 0.4, distance: 2.9, aim: 0.12, turn: 1, time: 15.2, cut: 0, explode: 0.65 },
  lessons: { face: 0.3, elevation: 0.95, distance: 2.5, aim: 0, turn: 1.12, time: 17, cut: 0, explode: 0 },
  contact: { face: 0.62, elevation: 0.2, distance: 2.0, aim: 0.05, turn: 1.25, time: 18.7, cut: 0, explode: 0 },
};

export const stopFor = (id) => STOPS[id] ?? STOPS.top;

export function blendStops(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return Object.fromEntries(Object.keys(a).map((key) => [key, a[key] + (b[key] - a[key]) * t]));
}

// Where that puts the camera in the (still) world: the building turns, the camera goes with it.
export const orbitOfStop = ({ face, turn, elevation, distance, aim }) => ({
  azimuth: face + turn * 2 * Math.PI,
  elevation,
  distance,
  aim,
});
