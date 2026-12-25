// The building's setting-out, in metres: x to the right, y up, z towards the street. Origin on the
// ground at the middle of the plan. A concept building made for this site, not a built project.
// tests/design.test.js checks these figures against Thai building regulations and a preliminary
// strength design: change a size here and run it.
export const GRID_X = [-7.6, -2.3, 2.6, 7.6]; // lines A-D
export const GRID_Z = [-5.6, 0, 5.6]; // lines 1-3
// Finished floor levels: six storeys, then the roof deck (kept under 23 m, where high-rise rules start).
export const LEVELS = [0.15, 4.65, 8.15, 11.65, 15.15, 18.65, 22.15];
export const ROOF = 6;
export const TOWER_TOP = 25.3; // the concrete core stands above the roof
export const TOP = 31; // clear of the mast, the highest thing on the building
export const SLAB = 0.15;
export const BEAM = { b: 0.3, h: 0.6 };
export const CANTILEVER = { b: 0.35, h: 0.7 };
export const COLUMN = 0.45;
export const WALL = 0.25;
export const STRUT = 0.6; // raking columns, diameter

// Lines A1, B1 and A2 have no column: the stair and lift walls carry them.
const ON_CORE = ["A1", "B1", "A2"];
export const COLUMNS = GRID_X.flatMap((x, i) => GRID_Z.map((z, j) => ({ x, z, mark: `${"ABCD"[i]}${j + 1}` })))
  .filter(({ mark }) => !ON_CORE.includes(mark));

// Storeys 4 and 5 are one box pushed out over the forecourt; its roof is the terrace of storey 6.
export const BOX = { from: 3, to: 5 };
const PLATE = { x0: -8, x1: 8, z0: -6, z1: 6 };
const BOX_PLATE = { x0: -8, x1: 9.8, z0: -6, z1: 8.2 };
export const plateOf = (level) => (level >= BOX.from && level <= BOX.to ? BOX_PLATE : PLATE);
// The inside face of a storey's outer walls.
export const roomOf = (storey) => {
  const { x0, x1, z0, z1 } = storey >= BOX.from && storey < BOX.to ? BOX_PLATE : PLATE;
  return { x0: x0 + 0.2, x1: x1 - 0.2, z0: z0 + 0.2, z1: z1 - 0.2 };
};

// Outer faces of the stair, but its x1 is the inner face of the wall it shares with the lift lobby.
export const STAIR = { x0: -8, x1: -4.65, z0: -6, z1: 1, tread: 0.27, landing: 1.5, gap: 0.1, waist: 0.15 };
export const STAIR_DOOR = { z0: -0.6, z1: 0.4, h: 2.2 };
export const LIFT = { x0: -4.65, x1: -2.15, z0: -6, z1: -3.8 };
export const ATRIUM = { x0: -2, x1: 2.3, z0: 0.5, z1: 4.6 };
export const SHAFT = { x0: 1.82, x1: 2.42, z0: -5.4, z1: -4.25 }; // pipes, beside the men's cubicle
export const ESCAPE = { x0: 4.2, z: [-6.72, -7.72], width: 0.9, tread: 0.28, landing: 1.3 }; // open steel stair
export const ESCAPE_DOOR = { x0: 3, x1: 3.9, h: 2.1 };
export const GUARD = 1.1; // height of balustrades and parapets

// Risers in one half-storey flight: as many as keep each at 175 mm or less.
export const risersIn = (storey) => Math.ceil((LEVELS[storey + 1] - LEVELS[storey]) / 2 / 0.175 - 1e-6);

// Foundations: driven precast piles, assumed good for 500 kN each. A real site needs a soil report.
export const PILE = { size: 0.35, length: 21, splice: 10.5, safe: 500 };
export const CAP = { size: 1.8, top: -0.6, h: 0.9, spacing: 1.05 };
export const MAT = { x0: -8.5, x1: -1.4, z0: -6.5, z1: 1.5, top: -1.5, h: 1.2, piles: [5, 6], spacing: [1.5, 1.38] };
export const STRUT_FEET = [
  { x: (GRID_X[0] + GRID_X[1]) / 2, z: 7.3, reach: (GRID_X[1] - GRID_X[0]) / 2 },
  { x: (GRID_X[2] + GRID_X[3]) / 2, z: 7.3, reach: (GRID_X[3] - GRID_X[2]) / 2 },
];

export const SITE = { x0: -19, x1: 19, z0: -13, z1: 20.5 };
export const STREET = { z0: 10, z1: 20 }; // the public right of way, pavements included
export const ROAD = { z0: 11.5, z1: 18.5 }; // two 3.5 m lanes
export const CULVERT = { z: 15, y: -3.1, w: 2.2, h: 2.2, t: 0.2 }; // under the road, running with it
export const DUCT_BANK = { z: 10.75, y: -1.6, w: 0.9, h: 0.66, manholes: [-11.5, 10.5] };

export const LAMPS = [[-15, 10.6], [-7.5, 10.6], [7.5, 10.6], [15, 10.6], [-15.5, -3], [12.6, -9]];
