// Life on the site: people, traffic, the lift, a survey drone, lamp light and rain. Everything here is
// drawn in instances and placed anew each frame; `update(time)` is all the stage has to call.
import * as THREE from "three";
import { LAMPS, LEVELS, LIFT, ROAD, ROOF, WALL } from "../building/plan.js";
import { DRUM, board, car, drone, drum, liftCar, mixer, person, props } from "../building/movers.js";
import { STAGGER } from "./buildingMaterials.js";
import { moveFor } from "./explode.js";

const QUARTER = Math.PI / 2;
const STEP = LEVELS[0]; // the ground floor is one step up from the paving
// Routes on plan [x, z], walked to the end and back. floor: storey, or none for outside.
// tests/life.test.js keeps them, and whoever stands about, clear of the building and of the walk inside.
export const WALKS = [
  { path: [[-18.9, 11.32], [18.9, 11.32]], pace: 1.35 },
  { path: [[18.9, 10], [12.4, 10], [10.4, 10.16], [-9.2, 10.16], [-10, 10], [-18.9, 10]], pace: 1.2, at: 0.6 }, // between trees and bollards
  { path: [[18.9, 19.95], [-18.9, 19.95]], pace: 1.4, at: 0.3 },
  { path: [[0.42, 10.1], [0.42, 5], [3.2, 3], [4.2, 2.6]], pace: 1.15, at: 0.1 }, // in at the door, up to the reception desk
  { path: [[9.8, -0.8], [9.8, 7.4], [8.6, 9.2], [5.8, 9.2]], pace: 1.1, vest: 0xf07a1c },
  { path: [[-8.5, 1.6], [-8.5, 9.2], [-5.8, 9.2]], pace: 1.2, at: 0.7, vest: 0xd8e23a },
  { path: [[-2.6, 5], [6.8, 5]], floor: 1, pace: 1 },
  { path: [[2.4, 5], [-2, 5]], floor: 2, pace: 0.9, vest: 0xf07a1c },
  { path: [[2.2, 5], [-2.2, 5]], floor: 4, pace: 1, at: 0.4 },
];
// People standing about: [x, storey or null, z, facing, vest].
export const STANDING = [
  [4.2, null, 8.72, Math.PI, 0xd8e23a], // at the total station
  [-3.6, null, 8.85, Math.PI, 0xf07a1c], [-4.65, null, 8.2, QUARTER, 0xd8e23a], // over the drawings
  [7.9, 3, 5, QUARTER * 0.7], [7.1, 3, 4.75, QUARTER * 1.1, 0xf07a1c], // in front of the schedule wall
  [-5.2, 2, 4.8, Math.PI], [2.6, 5, 5, -QUARTER], // at the lab bench; by the boardroom
];
const SHIRTS = [0xdfe3e6, 0x4c6d8f, 0x8c3f38, 0xc9b18a, 0x36454f, 0x6f8f72];
const STRIDE = { length: 1.5, swing: 0.44 }; // metres per full cycle, radians
// Thai traffic keeps left: the lane by the building runs towards +x.
const LANES = [{ z: ROAD.z0 + 1.75, dir: 1 }, { z: ROAD.z1 - 1.75, dir: -1 }];
const TRACK = 130, SPEED = 7; // metres of road before a car comes round again, metres a second
const TRAFFIC = [
  { lane: 0, at: 0, paint: 0xb9c0c4 }, { lane: 0, at: 48, paint: 0x23374f }, { lane: 0, at: 92, paint: 0x7c1f1c },
  { lane: 1, at: 22, paint: 0xe9e6de }, { lane: 1, at: 104, paint: 0x2b2d30 },
  { lane: 1, at: 62, paint: 0xc98d3e, mixer: true },
];
const ROAD_TOP = -0.118;
const LIFT_STOPS = [0, 3, 1, 5, 2, 4], LIFT_SPEED = 1.6, LIFT_WAIT = 3;

const smooth = (t) => t * t * (3 - 2 * t);

export function createLife({ meshOf, uniforms }) {
  const root = new THREE.Group();
  const matrix = new THREE.Matrix4(), local = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1), spot = new THREE.Vector3();
  const place = (x, y, z, heading, pitch = 0, roll = 0) => matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler.set(pitch, heading, roll, "YXZ")), one);

  // One moving thing, `count` times over: a mesh for each of its materials.
  const herd = (packed, count, options) => {
    const meshes = packed.map((part) => meshOf(part, { count, ...options }));
    meshes.forEach((mesh) => root.add(mesh));
    return {
      meshes,
      set: (i, m) => meshes.forEach((mesh) => mesh.setMatrixAt(i, m)),
      paint: (i, hex) => meshes.forEach((mesh) => mesh.setColorAt(i, new THREE.Color(hex))),
      done: () => meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; }),
    };
  };

  // Whatever belongs to a storey goes up with it when the building pulls apart: the shader reads this.
  const moveOf = (count) => new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const riseWith = (attribute, i, storey) => {
    const { move, order } = moveFor({ layer: "interior", storey, out: [0, 0] });
    attribute.setXYZW(i, ...move, order);
  };

  // ---- People ----
  const crowd = [...WALKS, ...STANDING.map(([x, floor, z, facing, vest]) => ({ stand: [x, z, facing], floor, vest }))];
  const crews = [true, false].map((helmet) => {
    const people = crowd.filter((one) => Boolean(one.vest) === helmet);
    const gait = new THREE.InstancedBufferAttribute(new Float32Array(people.length * 2), 2), move = moveOf(people.length);
    const group = herd(person({ helmet }), people.length, { walker: true, gait, move });
    people.forEach((one, i) => {
      riseWith(move, i, one.floor ?? 0);
      group.paint(i, one.vest ?? SHIRTS[i % SHIRTS.length]);
      if (!one.path) return;
      one.legs = one.path.slice(1).map((b, k) => {
        const a = one.path[k];
        return { a, b, long: Math.hypot(b[0] - a[0], b[1] - a[1]) };
      });
      one.long = one.legs.reduce((sum, leg) => sum + leg.long, 0);
      one.heading = null;
    });
    return { people, gait, group };
  });
  const floorAt = (floor, x, z) => (floor != null ? LEVELS[floor] : x > -8 && x < 8 && z < 7.5 && z > -6 ? STEP : 0);
  const walk = (one, time) => {
    // There and back again, with a short stop at each end.
    const rest = 2.2 * one.pace, lap = 2 * (one.long + rest);
    let way = (time * one.pace + (one.at ?? 0) * lap) % lap;
    const back = way > one.long + rest;
    if (back) way -= one.long + rest;
    const walked = Math.min(way, one.long);
    let along = back ? one.long - walked : walked;
    let leg = one.legs[0];
    for (leg of one.legs) {
      if (along <= leg.long || leg === one.legs.at(-1)) break; // rounding can leave a hair more than the last leg is long
      along -= leg.long;
    }
    const k = Math.min(along / leg.long, 1), sign = back ? -1 : 1;
    const x = leg.a[0] + (leg.b[0] - leg.a[0]) * k, z = leg.a[1] + (leg.b[1] - leg.a[1]) * k;
    const wanted = Math.atan2((leg.b[0] - leg.a[0]) * sign, (leg.b[1] - leg.a[1]) * sign);
    return { x, z, wanted, stride: (walked / STRIDE.length) * 2 * Math.PI, swing: way >= one.long ? 0 : STRIDE.swing * Math.min((one.long - way) * 2, way * 2, 1) };
  };

  // ---- Traffic, drone and lift ----
  const cars = TRAFFIC.filter((v) => !v.mixer), trucks = TRAFFIC.filter((v) => v.mixer);
  const carHerd = herd(car(), cars.length), truckHerd = herd(mixer(), trucks.length), drumHerd = herd(drum(), trucks.length);
  cars.forEach((v, i) => carHerd.paint(i, v.paint));
  trucks.forEach((v, i) => truckHerd.paint(i, v.paint));
  const flyer = herd(drone(), 1);
  const cabinMove = moveOf(1), cabin = herd(liftCar(), 1, { layer: "services", move: cabinMove });
  const still = [[props(), 4.2, 8.2], [board(), -3.6, 8.2]];
  still.forEach(([packed, x, z]) => {
    const item = herd(packed, 1);
    item.set(0, place(x, 0, z, 0));
  });
  const liftLegs = LIFT_STOPS.map((from, i) => {
    const a = LEVELS[from], b = LEVELS[LIFT_STOPS[(i + 1) % LIFT_STOPS.length]];
    return { a, b, ride: Math.abs(b - a) / LIFT_SPEED + 1 };
  });
  const liftLap = liftLegs.reduce((sum, leg) => sum + leg.ride + LIFT_WAIT, 0);
  const liftAt = (time) => {
    let t = time % liftLap;
    for (const { a, b, ride } of liftLegs) {
      if (t < LIFT_WAIT) return a;
      t -= LIFT_WAIT;
      if (t < ride) return a + (b - a) * smooth(t / ride);
      t -= ride;
    }
    return liftLegs[0].a;
  };
  const storeyAt = (y) => { // 1.5: halfway between storeys 1 and 2, counted from 0
    const s = LEVELS.findLastIndex((level) => level <= y);
    return s + (y - LEVELS[s]) / (LEVELS[s + 1] - LEVELS[s]);
  };

  // ---- Soft spots on the ground: shadow under whoever moves, light under the lamps ----
  const spotMaterial = (colour, light) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...uniforms, uColour: { value: new THREE.Color(colour) } },
    vertexShader: `
attribute vec4 aMove;
uniform float uExplode;
varying vec2 vSpot;
varying vec3 vRest;
${STAGGER}
void main() {
  vSpot = position.xz * 2.0;
  vec4 rest = instanceMatrix * vec4(position, 1.0);
  vRest = rest.xyz;
  rest.xyz += aMove.xyz * stagger(uExplode, aMove.w);
  gl_Position = projectionMatrix * modelViewMatrix * rest;
}`,
    fragmentShader: `
uniform float uLamps, uReveal, uXray, uXrayX, uSlice, uCut;
uniform vec3 uColour;
varying vec2 vSpot;
varying vec3 vRest;
void main() {
  if (abs(vRest.x) > 18.95 || vRest.y > uSlice || uCut > 0.5 || (uXray > 0.0 && gl_FragCoord.x > uXrayX)) discard;
  float near = 1.0 - smoothstep(0.0, 1.0, length(vSpot));
  float alpha = ${light ? "near * near * 0.55 * uLamps" : "near * 0.5"} * step(1.0, uReveal);
  gl_FragColor = vec4(uColour, alpha);
  #include <colorspace_fragment>
}`,
  });
  const spots = (material, count) => {
    const patchOfGround = new THREE.PlaneGeometry(1, 1).rotateX(-QUARTER).setAttribute("aMove", moveOf(count));
    const mesh = new THREE.InstancedMesh(patchOfGround, material, count);
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const sized = (x, y, z, w, d) => matrix.compose(spot.set(x, y, z), turn.identity(), new THREE.Vector3(w, 1, d));
  const people = crews.flatMap((crew) => crew.people);
  const shade = spots(spotMaterial(0x000000, false), people.length + TRAFFIC.length);
  people.forEach((one, i) => riseWith(shade.geometry.attributes.aMove, i, one.floor ?? 0));
  const pools = [
    ...LAMPS.map(([x, z]) => [x, 0.03, z + (z > 0 ? 1.05 : 0.85), 8.5, 8.5]),
    [0, STEP + 0.02, 7.2, 5.5, 3.5], ...[-6.5, -3.9, 3.9, 6.5].map((x) => [x, 0.03, 7.2, 4.4, 4.4]),
  ];
  const light = spots(spotMaterial(0xffc27a, true), pools.length);
  pools.forEach((pool, i) => light.setMatrixAt(i, sized(...pool)));

  // ---- Rain: streaks that stop at whatever roof is below them ----
  const DROPS = 4200, seeds = new Float32Array(DROPS * 6), ends = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) {
    const seed = [0, 1, 2].map((k) => Math.abs(Math.sin((i + 1) * (12.9898 + k * 37.719)) * 43758.5453) % 1);
    seeds.set([...seed, ...seed], i * 6);
    ends[i * 2 + 1] = 1;
  }
  const drops = new THREE.BufferGeometry();
  drops.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  drops.setAttribute("aEnd", new THREE.BufferAttribute(ends, 1));
  const rain = new THREE.LineSegments(drops, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
attribute float aEnd;
uniform float uTime;
varying float vFade;
void main() {
  float x = mix(-22.0, 22.0, position.x), z = mix(-16.0, 23.0, position.z);
  float fall = fract(position.y + uTime * (0.55 + 0.2 * position.x));
  float y = 34.0 * (1.0 - fall) + aEnd * 0.7;
  bool main_ = abs(x) < 8.0 && abs(z) < 6.0, box = x > -8.0 && x < 9.8 && z > -6.0 && z < 8.2;
  float roof = main_ ? ${LEVELS[ROOF].toFixed(2)} : box ? ${LEVELS[5].toFixed(2)} : 0.0;
  vFade = y > roof ? 0.35 + 0.65 * aEnd : 0.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(x + aEnd * 0.05, max(y, roof), z, 1.0);
}`,
    fragmentShader: `
uniform float uWet;
varying float vFade;
void main() {
  gl_FragColor = vec4(0.72, 0.8, 0.88, 0.34 * uWet * vFade);
  #include <colorspace_fragment>
}`,
  }));
  rain.frustumCulled = false;
  root.add(rain);

  const update = (time, dt) => {
    let shadeAt = 0;
    for (const { people: list, gait, group } of crews) {
      list.forEach((one, i) => {
        if (one.stand) {
          const [x, z, facing] = one.stand, y = floorAt(one.floor, x, z);
          group.set(i, place(x, y, z, facing + Math.sin(time * 0.4 + i) * 0.12));
          gait.setXY(i, time * 1.1 + i, 0.05);
          shade.setMatrixAt(shadeAt++, sized(x, y + 0.02, z, 0.95, 0.95));
          return;
        }
        const { x, z, wanted, stride, swing } = walk(one, time);
        // Turn on the spot over a moment instead of snapping round.
        one.heading ??= wanted;
        one.heading += Math.atan2(Math.sin(wanted - one.heading), Math.cos(wanted - one.heading)) * (1 - Math.exp(-dt / 0.18));
        const y = floorAt(one.floor, x, z);
        group.set(i, place(x, y + Math.abs(Math.cos(stride)) * 0.03 * (swing / STRIDE.swing), z, one.heading));
        gait.setXY(i, stride, swing);
        shade.setMatrixAt(shadeAt++, sized(x, y + 0.02, z, 0.95, 0.95));
      });
      gait.needsUpdate = true;
      group.done();
    }
    const drive = (list, group, each) => list.forEach((v, i) => {
      const lane = LANES[v.lane];
      const x = (((v.at + time * SPEED) % TRACK) - TRACK / 2) * lane.dir;
      const m = place(x, ROAD_TOP, lane.z, lane.dir * QUARTER);
      group.set(i, m);
      each?.(i, m);
      shade.setMatrixAt(shadeAt++, sized(x, ROAD_TOP + 0.02, lane.z, v.mixer ? 10 : 5.6, v.mixer ? 3.9 : 2.9));
    });
    drive(cars, carHerd);
    drive(trucks, truckHerd, (i, m) => {
      local.makeRotationFromEuler(euler.set(DRUM.tilt, 0, time * 0.9, "XYZ")).setPosition(...DRUM.at);
      drumHerd.set(i, local.premultiply(m));
    });
    [carHerd, truckHerd, drumHerd].forEach((group) => group.done());
    shade.instanceMatrix.needsUpdate = true;

    const a = time * 0.16, reach = 14.5 + Math.sin(time * 0.11) * 2;
    flyer.set(0, place(1 + Math.cos(a) * reach, 17 + Math.sin(time * 0.23) * 7, 1 + Math.sin(a) * reach, -a, 0.14, Math.sin(time * 0.9) * 0.05));
    flyer.done();
    const height = liftAt(time);
    cabin.set(0, place((LIFT.x0 + LIFT.x1 + 0) / 2, height, (LIFT.z0 + LIFT.z1) / 2 + WALL * 0.1, 0));
    riseWith(cabinMove, 0, storeyAt(height));
    cabinMove.needsUpdate = true;
    cabin.done();
    rain.visible = uniforms.uWet.value > 0.001;
  };

  return { root, update };
}
