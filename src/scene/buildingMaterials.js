// The building's shaders. Every vertex knows its element, so one uniform can peel panels off one by
// one, pull storeys apart, light windows or pick out a single beam, all in the model's merged meshes.
import * as THREE from "three";
import { SPREAD } from "./explode.js";

const GOLD = new THREE.Color(0xe3a857);
const LAMP = new THREE.Color(0xffa24a);
// Heights (model metres) the scan line travels between, and how far the site spreads from its centre.
const FOOT = -1.6;
const TOP = 8.2;
const SITE_REACH = 30;

export const createUniforms = () => ({
  uExplode: { value: 0 },
  uDraw: { value: 0 }, // 0 blank sheet, 1 line drawing complete
  uReveal: { value: 0 }, // 0 nothing built yet, 1 finished
  uLamps: { value: 0 },
  uPick: { value: -1 },
  uCentre: { value: new THREE.Vector3() },
  uGold: { value: GOLD },
  uLamp: { value: LAMP },
});
export const createGroupUniforms = () => ({
  uCut: { value: 0 }, // 0 in place, 1 scanned away
  uHot: { value: 0 }, // 1 picked out from the layer list
  uDim: { value: 0 }, // 1 stepped back while another layer is picked out
});

const VERTEX_HEAD = /* glsl */ `
attribute vec4 aMove;    // xyz: exploded offset in metres, w: its turn in the sequence
attribute vec2 aElement; // x: element index, y: how brightly its glass is lit
uniform float uExplode;
varying vec3 vRest;
varying vec3 vElement;   // index, lamp, turn
float stagger(float amount, float order) {
  return smoothstep(0.0, 1.0, amount * ${(1 + SPREAD).toFixed(2)} - order * ${SPREAD.toFixed(2)});
}
`;
const VERTEX_MOVE = /* glsl */ `
vRest = position;
vElement = vec3(aElement, aMove.w);
transformed += aMove.xyz * stagger(uExplode, aMove.w);
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uReveal, uCut, uLamps, uPick, uHot, uDim;
uniform vec3 uCentre, uGold, uLamp;
varying vec3 vRest;
varying vec3 vElement;
float stagger(float amount, float order) {
  return smoothstep(0.0, 1.0, amount * ${(1 + SPREAD).toFixed(2)} - order * ${SPREAD.toFixed(2)});
}
// Distance to the scan line in metres, negative where the element is scanned away.
float scanGap() {
#ifdef IS_SITE
  float reach = length(vRest.xz - uCentre.xz);
  float built = mix(-1.0, ${SITE_REACH.toFixed(1)}, smoothstep(0.0, 0.45, uReveal)) - reach;
  float kept = mix(${SITE_REACH.toFixed(1)}, -1.0, uCut) - reach;
#else
  float built = mix(${FOOT.toFixed(1)}, ${TOP.toFixed(1)}, smoothstep(0.2, 1.0, uReveal)) - vRest.y;
  float kept = mix(${TOP.toFixed(1)}, ${FOOT.toFixed(1)}, stagger(uCut, vElement.z)) - vRest.y;
#endif
  return min(uReveal >= 1.0 ? 1e3 : built, uCut <= 0.0 ? 1e3 : kept);
}
`;
const FRAGMENT_DISCARD = /* glsl */ `
float gap = scanGap();
if (gap < 0.0) discard;
`;

// `depth` patches the shadow pass: same shape, no colour.
function patch(material, uniforms, { site = false, lit = false, depth = false } = {}) {
  if (site) material.defines = { ...material.defines, IS_SITE: "" };
  if (lit) material.defines = { ...material.defines, IS_LIT: "" };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX_MOVE}`);
    let fragment = FRAGMENT_HEAD + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${FRAGMENT_DISCARD}`);
    if (!depth) {
      fragment = fragment
        .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
diffuseColor.rgb *= 1.0 - 0.6 * uDim;
#ifdef IS_SITE
  diffuseColor.rgb *= 0.6; // paving steps back: the building is the brightest thing on the page
#endif
#ifdef IS_LIT
  float lamp = uLamps * vElement.y;
  diffuseColor.a = mix(diffuseColor.a, 0.92, lamp);
#endif`)
        .replace("#include <emissivemap_fragment>", /* glsl */ `#include <emissivemap_fragment>
float picked = step(abs(vElement.x - uPick), 0.5);
totalEmissiveRadiance += uGold * (0.28 * uHot + 0.55 * picked);
totalEmissiveRadiance += uGold * 5.0 * smoothstep(0.32, 0.0, gap);
#ifdef IS_LIT
  // Brighter towards the ceiling, where the lamps are.
  totalEmissiveRadiance += uLamp * lamp * (0.55 + 0.75 * smoothstep(0.0, 6.0, vRest.y));
#endif`);
    }
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => `building-${site}-${lit}-${depth}`;
  return material;
}

export const buildingMaterial = (source, uniforms, options) => patch(source.clone(), uniforms, options);
export const shadowMaterial = (uniforms, options) =>
  patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), uniforms, { ...options, depth: true });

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
uniform float uReveal, uCut, uExplode, uDraw;
uniform vec3 uGold;
varying vec3 vRest;
void main() {
  float drawn = mix(${FOOT.toFixed(1)}, ${TOP.toFixed(1)}, uDraw);
  if (vRest.y > drawn) discard;
  float built = mix(${FOOT.toFixed(1)}, ${TOP.toFixed(1)}, smoothstep(0.2, 1.0, uReveal));
  float sketch = uReveal >= 1.0 ? 0.0 : smoothstep(-0.2, 0.2, vRest.y - built);
  float ghost = max(sketch * 0.75, uCut * 0.4) * (1.0 - min(uExplode * 3.0, 1.0));
  float tip = uDraw < 1.0 ? smoothstep(0.5, 0.0, drawn - vRest.y) : 0.0;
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
    uniforms,
    vertexShader: `${VERTEX_HEAD}
void main() {
  vec3 transformed = position;
  ${VERTEX_MOVE}
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
}`,
    fragmentShader: /* glsl */ `
varying vec3 vRest;
varying vec3 vElement;
void main() {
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
uniform float uDraw, uRadius;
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
  float shade = 0.75 * smoothstep(1.25, 0.35, reach);
  vec3 colour = uGold * 0.9;
  float ink = (fine + bold) * fade;
  gl_FragColor = vec4(mix(vec3(0.0), colour, ink / max(ink + shade, 1e-4)), max(ink, shade * uDraw));
  #include <colorspace_fragment>
}`,
  });
}
