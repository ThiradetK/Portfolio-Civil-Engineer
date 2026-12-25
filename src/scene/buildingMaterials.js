// The building's shaders. Every vertex knows its element, so a few uniforms can scan the walls away, pull
// storeys apart, slice the building open, see through its concrete or pick out a single beam, all in a
// few dozen merged meshes.
import * as THREE from "three";
import { TOP } from "../building/plan.js";
import { SPREAD } from "./explode.js";

const GOLD = new THREE.Color(0xe3a857);
const LAMP = new THREE.Color(0xffb468);
// Heights (model metres) the scan line travels between, and how far the site spreads from its centre.
const FOOT = -0.5;
const SITE_REACH = 30;
const SITE_EDGE = 18.95; // traffic leaves the model here

export const createUniforms = () => ({
  uExplode: { value: 0 },
  uDraw: { value: 0 }, // 0 blank sheet, 1 line drawing complete
  uReveal: { value: 0 }, // 0 nothing built yet, 1 finished
  uXray: { value: 0 }, // how much of the X-ray is on (0..1), and where its line stands (canvas pixels)
  uXrayX: { value: 1e6 },
  uSlice: { value: TOP }, // everything above this height is cut off
  uLamps: { value: 0 },
  uAmbient: { value: new THREE.Color() }, // light from all round, for the matte surfaces
  uInside: { value: 0 }, // 1 while walking through the building
  uWet: { value: 0 }, // rain
  uTime: { value: 0 },
  uFins: { value: new THREE.Vector2() }, // turn of the sun fins on the front and on the side
  uPick: { value: -1 },
  uCentre: { value: new THREE.Vector3() },
  uPixel: { value: 0.001 }, // metres one pixel covers, one metre from the camera
  uRatio: { value: 1 }, // canvas pixels per page pixel
  uGold: { value: GOLD },
  uLamp: { value: LAMP },
});
export const createGroupUniforms = (layer) => ({
  uSite: { value: layer === "site" }, // the ground: spreads out from the middle, gets wet
  uLife: { value: layer === "life" }, // whatever moves: leaves at the edge of the model
  uHides: { value: GHOSTS.includes(layer) || LEFT_OUT.includes(layer) }, // left out of the X-ray
  uHatch: { value: GHOSTS.includes(layer) }, // structure: hatched where it is cut
  uCut: { value: 0 }, // 0 in place, 1 scanned away
  uHot: { value: 0 }, // 1 picked out from the layer list
  uDim: { value: 0 }, // 1 stepped back while another layer is picked out
});

// Layers whose concrete turns to a ghost in the X-ray, and those that are simply left out of it.
export const GHOSTS = ["ground", "slab", "frame", "core", "envelope"];
const LEFT_OUT = ["facade", "interior", "site", "life"];
export const hiddenByXray = (layer) => LEFT_OUT.includes(layer);

export const STAGGER = /* glsl */ `
float stagger(float amount, float order) {
  return smoothstep(0.0, 1.0, amount * ${(1 + SPREAD).toFixed(2)} - order * ${SPREAD.toFixed(2)});
}
`;
const VERTEX_HEAD = /* glsl */ `
attribute vec4 aMove;    // xyz: exploded offset in metres, w: its turn in the sequence
attribute vec2 aElement; // x: element index, y: how metallic
attribute vec4 aTint;    // colour (sRGB) and roughness
#ifdef IS_WALKER
attribute vec2 aGait;    // x: where in the stride, y: how wide the stride is
#endif
uniform float uExplode, uTime;
uniform vec2 uFins;
varying vec3 vRest;
varying vec3 vElement;   // index, metal, turn in the sequence
varying vec4 vTint;
varying vec2 vDetail;
${STAGGER}
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec2 turned(vec2 v, float a) { return vec2(v.x * cos(a) + v.y * sin(a), -v.x * sin(a) + v.y * cos(a)); }
// Fins, fan blades and limbs turn about a point of their own.
vec3 limb(vec3 p, float isPoint) {
#ifdef IS_WALKER
  if (aElement.x < 0.5) return p;
  float hinge = aElement.x < 2.5 ? 0.92 : 1.42;
  float side = mod(aElement.x, 2.0) * 2.0 - 1.0;
  float swing = sin(aGait.x) * aGait.y * side * (aElement.x < 2.5 ? 1.0 : -0.8);
  p.yz = turned(p.yz - vec2(hinge, 0.0) * isPoint, swing) + vec2(hinge, 0.0) * isPoint;
#endif
#ifdef IS_FIN
  float angle = uv.x > 9.9 ? uFins.y : uFins.x;
  p.xz = turned(p.xz - uv * isPoint, angle) + uv * isPoint;
#endif
#ifdef IS_SPIN
  p.xz = turned(p.xz - uv * isPoint, uTime * 9.0) + uv * isPoint;
#endif
  return p;
}
`;
const VERTEX_MOVE = /* glsl */ `
transformed = limb(position, 1.0);
#ifdef USE_INSTANCING
  vRest = (instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vRest = transformed;
#endif
vElement = vec3(aElement, aMove.w);
vTint = vec4(linear(aTint.rgb), aTint.a);
#ifdef USE_INSTANCING_COLOR
  if (aElement.y < 0.0) vTint.rgb = instanceColor.rgb; // a car's paint, a worker's vest
#endif
vDetail = uv;
#ifdef IS_LEAF
  float loose = max(vRest.y - 0.3, 0.0) * 0.014;
  transformed.x += sin(uTime * 1.3 + vRest.x * 0.9 + vRest.z * 0.6) * loose;
  transformed.z += sin(uTime * 1.7 + vRest.z * 1.1 + vRest.y) * loose * 0.7;
#endif
transformed += aMove.xyz * stagger(uExplode, aMove.w);
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uReveal, uCut, uXray, uXrayX, uSlice, uLamps, uInside, uWet, uTime, uPick, uHot, uDim, uRatio, uBlink;
uniform bool uSite, uLife, uHides, uHatch;
uniform vec3 uCentre, uGold, uLamp, uAmbient;
varying vec3 vRest;
varying vec3 vElement;
varying vec4 vTint;
varying vec2 vDetail;
#ifdef HAS_DETAIL
uniform sampler2D uDetail;
uniform float uDetailScale, uBump;
#endif
#if defined(IS_SCREEN) || defined(IS_LEAF)
uniform sampler2D uPicture;
#endif
${STAGGER}
// Metres from this point to the nearest scan line; below zero it is not there (yet, or any more).
float scanGap() {
  float built, kept;
  if (uSite) {
  float reach = length(vRest.xz - uCentre.xz);
  built = mix(-1.0, ${SITE_REACH.toFixed(1)}, smoothstep(0.0, 0.45, uReveal)) - reach;
  kept = mix(${SITE_REACH.toFixed(1)}, -1.0, uCut) - reach;
  } else {
  built = mix(${FOOT.toFixed(1)}, ${TOP.toFixed(1)}, smoothstep(0.2, 1.0, uReveal)) - vRest.y;
  kept = mix(${TOP.toFixed(1)}, ${FOOT.toFixed(1)}, stagger(uCut, vElement.z)) - vRest.y;
  }
  return min(uReveal >= 1.0 ? 1e3 : built, uCut <= 0.0 ? 1e3 : kept);
}
bool seenThrough() { return uXray > 0.0 && gl_FragCoord.x > uXrayX; }
// 1 inside the building's rooms, 0 outside.
float indoors(vec3 p) {
  float box = step(11.65, p.y) * step(p.y, 18.5);
  vec3 low = step(vec3(-7.83, 0.1, -5.83), p);
  vec3 high = step(p, vec3(mix(7.83, 9.68, box), 22.02, mix(5.88, 8.08, box)));
  return low.x * low.y * low.z * high.x * high.y * high.z;
}
`;
// STILL: nothing is being scanned, sliced or seen through, so the graphics card may skip hidden pixels.
const FRAGMENT_DISCARD = /* glsl */ `
#ifdef STILL
float gap = 1e3;
#else
float gap = scanGap();
if (gap < 0.0 || vRest.y > uSlice) discard;
#endif
#if !defined(IS_DEPTH) && !(defined(STILL) && !defined(GOES_BELOW))
  bool within = seenThrough();
  if (vRest.y < -0.31 && !within) discard; // what is underground only shows in the X-ray
  if (within && uHides) discard;
  if (uLife && abs(vRest.x) > ${SITE_EDGE.toFixed(2)}) discard;
#endif
#ifdef IS_LEAF
  float leaves = texture2D(uPicture, vDetail).a;
  #ifndef IS_DEPTH
    // A spray seen from the side is a line of streaks: leave it out.
    vec3 flat_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    leaves *= smoothstep(0.12, 0.38, abs(dot(flat_, normalize(vViewPosition))));
  #endif
  if (leaves < 0.45) discard;
#endif
`;
const FRAGMENT_COLOUR = /* glsl */ `#include <color_fragment>
diffuseColor.rgb = vTint.rgb;
vec4 detail = vec4(0.5, 0.5, 0.7, 1.0);
#ifdef HAS_DETAIL
  detail = texture2D(uDetail, vDetail * uDetailScale);
  diffuseColor.rgb *= 0.35 + 1.3 * detail.r;
#endif
#ifdef IS_LEAF
  diffuseColor.rgb *= 0.55 + 0.9 * texture2D(uPicture, vDetail).g;
#endif
float room = indoors(vRest);
float wet = uSite ? uWet * (1.0 - room) : 0.0;
if (uSite) diffuseColor.rgb *= 0.78 * (1.0 - 0.45 * wet); // the ground steps back: the building is the brightest thing here
diffuseColor.rgb *= 1.0 - 0.6 * uDim;
#ifdef IS_GLASS
  float facing = abs(dot(normalize(vViewPosition), normalize(vNormal)));
  diffuseColor.a = mix(0.62, mix(0.16, 0.05, uInside), smoothstep(0.0, 0.75, facing)) * mix(1.0, 0.55, uLamps);
#endif`;
const FRAGMENT_GLOW = /* glsl */ `#include <emissivemap_fragment>
float picked = uLife ? 0.0 : step(abs(vElement.x - uPick), 0.5);
if (uLife) gap = min(gap, (${SITE_EDGE.toFixed(2)} - abs(vRest.x)) * 0.5);
#ifndef IS_GLASS
  // Room light: a little by day, the lamps after dark. It comes from windows and lamps, so floors get
  // most of it, ceilings what bounces back, and walls something in between that depends on the way they face.
  vec3 inWorld = (vec4(normal, 0.0) * viewMatrix).xyz;
  float lit = 0.62 + 0.3 * inWorld.y + 0.16 * inWorld.z - 0.1 * abs(inWorld.x);
  totalEmissiveRadiance += diffuseColor.rgb * room * lit * (uLamp * uLamps * 1.15 + vec3(1.0, 0.97, 0.92) * (0.12 + 0.2 * uInside) * (1.0 - uLamps * 0.6));
#endif
#ifdef IS_LAMP
  totalEmissiveRadiance += diffuseColor.rgb * (uBlink > 0.5
    ? 0.4 + 4.0 * smoothstep(0.55, 0.9, sin(uTime * 2.6 + vElement.x))
    : 0.25 + 0.6 * room + 3.2 * uLamps);
#endif
#ifdef IS_SCREEN
  totalEmissiveRadiance += texture2D(uPicture, vDetail).rgb * 0.85;
  diffuseColor.rgb = vec3(0.02);
#endif
#ifdef IS_MATTE
  // No reflections to look up: the light all round is one colour, a wet street gets a sheen of it.
  float upward = normal.y * 0.5 + 0.5; // near enough: the camera is never far from level
  totalEmissiveRadiance += diffuseColor.rgb * uAmbient * (0.65 + 0.5 * upward);
  float grazing = 1.0 - abs(dot(normalize(vViewPosition), normal));
  totalEmissiveRadiance += wet * grazing * grazing * grazing * detail.r * (uAmbient * 0.5 + uLamp * uLamps * 0.12);
#endif
totalEmissiveRadiance += uGold * (0.28 * uHot + 0.55 * picked);
totalEmissiveRadiance += uGold * 5.0 * smoothstep(0.32, 0.0, gap);
if (uSlice < ${TOP.toFixed(1)}) totalEmissiveRadiance += uGold * 1.6 * smoothstep(0.05, 0.0, uSlice - vRest.y);
if (uXray > 0.0) totalEmissiveRadiance += uGold * 4.0 * smoothstep(3.0 * uRatio, 0.0, abs(gl_FragCoord.x - uXrayX));`;
const FRAGMENT_BUMP = /* glsl */ `#include <normal_fragment_maps>
#ifdef HAS_DETAIL
{
  vec2 st = vDetail * uDetailScale;
  vec2 rise = (vec2(texture2D(uDetail, st + dFdx(st)).g, texture2D(uDetail, st + dFdy(st)).g) - detail.g) * uBump * (1.0 - 0.7 * wet);
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * (rise.x * r1 + rise.y * r2));
}
#endif`;
// A solid cut open shows the inside of its far faces: paint them flat, hatched like a section drawing.
const FRAGMENT_CUT = /* glsl */ `#include <opaque_fragment>
#ifdef IS_SOLID
if (!gl_FrontFacing && !uLife) {
  if (uHatch) {
    float hatch = step(0.62, fract((gl_FragCoord.x + gl_FragCoord.y) / (7.0 * uRatio)));
    gl_FragColor.rgb = mix(uGold * 0.16, uGold * 0.95, hatch);
  } else gl_FragColor.rgb = vec3(0.035);
}
#endif`;

// Which shader switches each material needs. `surface` names its detail picture (building/surfaces.js).
const KINDS = {
  concrete: { surface: "concrete", bump: 0.006, matte: true, defines: ["IS_SOLID", "IS_MATTE"] },
  board: { surface: "board", bump: 0.014, matte: true, defines: ["IS_SOLID", "IS_MATTE"] },
  solid: { defines: ["IS_SOLID"] },
  tile: { surface: "tile", bump: 0.003, defines: ["IS_SOLID"] },
  timber: { surface: "timber", bump: 0.004, defines: ["IS_SOLID"] },
  paving: { surface: "paving", bump: 0.005, matte: true, defines: ["IS_SOLID", "IS_MATTE"] },
  asphalt: { surface: "asphalt", bump: 0.006, matte: true, defines: ["IS_SOLID", "IS_MATTE"] },
  grass: { surface: "grass", bump: 0.03, matte: true, defines: ["IS_SOLID", "IS_MATTE"] },
  leaf: { picture: "leaf", matte: true, defines: ["IS_LEAF", "IS_MATTE"], double: true },
  glass: { defines: ["IS_GLASS"], double: true, clear: true },
  lamp: { defines: ["IS_LAMP"] },
  beacon: { blink: 1, defines: ["IS_LAMP"] },
  screen: { picture: "screens", defines: ["IS_SCREEN"], double: true },
  fin: { defines: ["IS_FIN", "IS_SOLID"] },
  spin: { defines: ["IS_SPIN"] },
};
// `depth` patches the shadow pass: same shape, no colour.
function patch(material, uniforms, { kind = "solid", layer = "", walker = false, depth = false, surfaces = {}, pictures = {} } = {}) {
  const { surface, bump = 0, blink = 0, picture, defines } = KINDS[kind];
  // The fewer different shaders, the sooner the page is ready: shadows only care about the shape.
  const names = depth ? defines.filter((name) => ["IS_FIN", "IS_LEAF"].includes(name)) : [...defines];
  if (walker) names.push("IS_WALKER");
  if (depth) names.push("IS_DEPTH");
  const detail = !depth && surfaces[surface];
  if (detail) names.push("HAS_DETAIL");
  material.defines = { ...material.defines, ...Object.fromEntries(names.map((name) => [name, ""])) };
  const own = {
    ...uniforms,
    uBlink: { value: blink },
    ...(detail && { uDetail: { value: detail.texture }, uDetailScale: { value: 1 / detail.metres }, uBump: { value: bump } }),
    ...(picture && { uPicture: { value: pictures[picture] } }),
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = limb(objectNormal, 0.0);")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX_MOVE}`);
    let fragment = FRAGMENT_HEAD + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${FRAGMENT_DISCARD}`);
    if (!depth) {
      fragment = fragment
        .replace("#include <color_fragment>", FRAGMENT_COLOUR)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vTint.a * (0.55 + 0.65 * detail.b) * (1.0 - 0.72 * wet), 0.04, 1.0);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = abs(vElement.y);")
        .replace("#include <normal_fragment_maps>", FRAGMENT_BUMP)
        .replace("#include <emissivemap_fragment>", FRAGMENT_GLOW)
        .replace("#include <opaque_fragment>", FRAGMENT_CUT);
    }
    shader.fragmentShader = fragment;
  };
  material.userData.below = ["services", "plumbing", "life"].includes(layer);
  material.customProgramCacheKey = () => `building ${Object.keys(material.defines)}`;
  return material;
}

export function setStill(material, still) {
  if (("STILL" in material.defines) === still) return;
  if (still) material.defines.STILL = "";
  else delete material.defines.STILL;
  if (still && material.userData.below) material.defines.GOES_BELOW = "";
  else delete material.defines.GOES_BELOW;
  material.needsUpdate = true;
}

export function buildingMaterial(uniforms, options) {
  const { double, clear, matte, defines } = KINDS[options.kind];
  const look = {
    side: double || defines.includes("IS_SOLID") ? THREE.DoubleSide : THREE.FrontSide,
    transparent: Boolean(clear),
    depthWrite: !clear,
    forceSinglePass: true, // glass: both faces in one go
  };
  // Concrete, ground and leaves are most of the picture and reflect nothing: the cheaper shader does.
  return patch(matte ? new THREE.MeshLambertMaterial(look) : new THREE.MeshStandardMaterial({ ...look, envMapIntensity: clear ? 2.2 : 1 }), uniforms, options);
}
export const castsShadow = (kind) => !["glass", "lamp", "beacon", "screen", "spin"].includes(kind);
export const shadowMaterial = (uniforms, options) =>
  patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), uniforms, { ...options, depth: true });

const MOVED = /* glsl */ `
attribute vec4 aMove;
attribute vec2 aElement;
uniform float uExplode;
varying vec3 vRest;
varying vec3 vElement;
${STAGGER}
`;

// Concrete as the X-ray sees it: only its edges and the faces that turn away. Adds light, so the bars show.
export function ghostMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms,
    vertexShader: `${MOVED}
varying vec3 vNormalView, vToEye;
void main() {
  vRest = position;
  vElement = vec3(aElement, aMove.w);
  vec4 view = modelViewMatrix * vec4(position + aMove.xyz * stagger(uExplode, aMove.w), 1.0);
  vNormalView = normalMatrix * normal;
  vToEye = -view.xyz;
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: `
uniform float uXray, uXrayX, uSlice, uCut, uPick, uHot, uDim, uRatio;
uniform vec3 uGold;
varying vec3 vRest, vElement, vNormalView, vToEye;
${STAGGER}
void main() {
  if (uXray <= 0.0 || gl_FragCoord.x <= uXrayX || vRest.y > uSlice) discard;
  if (uCut > 0.0 && vRest.y > mix(${TOP.toFixed(1)}, ${FOOT.toFixed(1)}, stagger(uCut, vElement.z))) discard;
  float edge = 1.0 - abs(dot(normalize(vNormalView), normalize(vToEye)));
  float picked = step(abs(vElement.x - uPick), 0.5);
  vec3 colour = vec3(0.30, 0.44, 0.55) * (0.03 + 0.3 * edge * edge * edge); // screen colours: they are added up
  colour += uGold * (0.12 * uHot + 0.35 * picked);
  gl_FragColor = vec4(colour * (1.0 - 0.7 * uDim), 1.0);
}`,
  });
}

// Reinforcement: one instance per bar, four sides each, never thinner than about a pixel.
export function steelMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms,
    vertexShader: `
attribute vec3 aFrom, aTo;
attribute vec2 aBar; // radius (metres), element
attribute vec4 aMove;
uniform float uExplode, uPixel;
varying vec3 vRest;
varying vec3 vNormalView;
varying vec3 vBar; // radius, element, how much of its pixel it fills
${STAGGER}
void main() {
  vec3 dir = normalize(aTo - aFrom);
  vec3 side = normalize(cross(dir, abs(dir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(side, dir);
  vRest = mix(aFrom, aTo, position.y);
  vec3 axis = vRest + aMove.xyz * stagger(uExplode, aMove.w);
  float pixel = -(modelViewMatrix * vec4(axis, 1.0)).z * uPixel * 0.62;
  float radius = max(aBar.x, pixel);
  vec3 n = side * position.x + up * position.z;
  vNormalView = normalMatrix * n;
  vBar = vec3(aBar, clamp(aBar.x / radius, 0.0, 1.0));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(axis + n * radius, 1.0);
}`,
    fragmentShader: `
uniform float uXray, uXrayX, uSlice, uPick, uHot, uDim, uCut;
uniform vec3 uGold;
varying vec3 vRest, vNormalView, vBar;
void main() {
  if (uXray <= 0.0 || gl_FragCoord.x <= uXrayX || vRest.y > uSlice || uCut >= 1.0) discard;
  float light = 0.42 + 0.58 * max(dot(normalize(vNormalView), normalize(vec3(-0.35, 0.8, 0.5))), 0.0);
  // Ties and mesh pale, main bars gold: the thicker, the deeper.
  vec3 colour = mix(vec3(0.27, 0.32, 0.36), uGold * vec3(0.95, 0.72, 0.5), smoothstep(0.0052, 0.0095, vBar.x));
  colour += uGold * (0.25 * uHot + 0.9 * step(abs(vBar.y - uPick), 0.5));
  gl_FragColor = vec4(colour * light * (1.0 - 0.6 * uDim), mix(0.3, 1.0, vBar.z) * (1.0 - uCut));
  #include <colorspace_fragment>
}`,
  });
}

// Drawn edges: the line drawing that comes before the building, and the ghost of whatever is cut away.
export function lineMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
varying vec3 vRest;
void main() {
  vRest = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float uReveal, uCut, uExplode, uDraw, uXray, uXrayX, uSlice;
uniform vec3 uGold;
varying vec3 vRest;
void main() {
  float drawn = mix(${FOOT.toFixed(1)}, ${TOP.toFixed(1)}, uDraw);
  if (vRest.y > drawn) discard;
  bool within = uXray > 0.0 && gl_FragCoord.x > uXrayX;
  if (vRest.y < -0.31 && !within) discard;
  float built = mix(${FOOT.toFixed(1)}, ${TOP.toFixed(1)}, smoothstep(0.2, 1.0, uReveal));
  float sketch = uReveal >= 1.0 ? 0.0 : smoothstep(-0.2, 0.2, vRest.y - built);
  float cut = vRest.y > uSlice ? 0.045 : 0.0; // a trace of what the slice took off
  float ghost = max(max(sketch * 0.75, uCut * 0.3), max(cut, within ? 0.16 : 0.0)) * (1.0 - min(uExplode * 3.0, 1.0));
  float tip = uDraw < 1.0 ? smoothstep(1.2, 0.0, drawn - vRest.y) : 0.0;
  float alpha = max(ghost, tip);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(mix(uGold, vec3(1.0, 0.93, 0.82), tip), alpha);
  #include <colorspace_fragment>
}`,
  });
}

// Writes the element index as a colour: read one pixel back to know what the pointer is on.
export function pickMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...uniforms, uThrough: { value: false }, uHidden: { value: false } },
    vertexShader: `${MOVED}
void main() {
  vRest = position;
  vElement = vec3(aElement, aMove.w);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position + aMove.xyz * stagger(uExplode, aMove.w), 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float uSlice;
uniform bool uThrough, uHidden; // the pointer is in the X-ray; this mesh is left out of it
varying vec3 vRest;
varying vec3 vElement;
void main() {
  if (vRest.y > uSlice || (uThrough ? uHidden : vRest.y < -0.31)) discard;
  float id = floor(vElement.x + 1.5);
  gl_FragColor = vec4(floor(id / 256.0) / 255.0, mod(id, 256.0) / 255.0, 0.0, 1.0);
}`,
  });
}
// Drawing-sheet floor: anti-aliased grid that fades out with distance, under a soft contact shadow.
export function floorMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
varying vec2 vGround;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vGround = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uCentre, uGold;
uniform float uDraw, uRadius, uXray, uXrayX;
varying vec2 vGround;
float lines(vec2 p, float size, float width) {
  vec2 grid = abs(fract(p / size - 0.5) - 0.5) * size;
  vec2 aa = fwidth(p);
  vec2 line = 1.0 - smoothstep(vec2(0.0), aa * width, grid);
  // Lines closer together than a pixel would shimmer: let them go.
  line *= 1.0 - smoothstep(0.15, 0.5, aa / size);
  return max(line.x, line.y);
}
void main() {
  vec2 p = vGround - uCentre.xz;
  float reach = length(p) / uRadius;
  float fade = smoothstep(4.2, 0.6, reach) * smoothstep(0.0, 1.0, uDraw * 5.0 - reach);
  float fine = lines(p, 2.5, 1.2) * 0.10;
  float bold = lines(p, 12.5, 1.6) * 0.30;
  float shade = 0.75 * smoothstep(1.9, 0.8, reach);
  if (uXray > 0.0 && gl_FragCoord.x > uXrayX) shade = 0.0; // nothing may cover the foundations
  vec3 colour = uGold * 0.9;
  float ink = (fine + bold) * fade;
  gl_FragColor = vec4(mix(vec3(0.0), colour, ink / max(ink + shade, 1e-4)), max(ink, shade * uDraw));
  #include <colorspace_fragment>
}`,
  });
}
