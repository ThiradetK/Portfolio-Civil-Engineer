// The 3D stage behind the page: builds the building, brings the site to life and draws it.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { model } from "../building/load.js";
import { TOP } from "../building/plan.js";
import { TOUR, createTour } from "../building/tour.js";
import {
  GHOSTS, buildingMaterial, castsShadow, createGroupUniforms, createUniforms, floorMaterial, ghostMaterial, hiddenByXray,
  lineMaterial, pickMaterial, setStill, shadowMaterial, steelMaterial,
} from "./buildingMaterials.js";
import { easeInOutCubic } from "./easing.js";
import { middle, stagger } from "./explode.js";
import { createLife } from "./life.js";
import { ORBIT_VIEWS, blendOrbit, orbitParamsOf, orbitPose } from "./orbitViews.js";
import { leafTexture, screensTexture, surfaceTexture } from "./pictures.js";
import { createSharpness } from "./sharpness.js";
import { STOPS, orbitOfStop } from "./stops.js";
import { lightAt } from "./sun.js";

const TWEEN_MS = 1200;
const DRAW_MS = 1500; // the line drawing
const BUILD_MS = 3200; // the scan line that turns it into the finished building
const FLY_IN_MS = 3000;
// Strip the walls and glazing; keep slabs, roof and services so the structure still reads as a building.
const CUTAWAY_GROUPS = ["envelope", "facade"];
const DESKTOP_MIN = 1024;
const BASE_FOV = 35;
const FIT_ASPECT = 1.15; // keep the horizontal field at least as wide as at this aspect
const STAGE = 0.55; // desktop: the building is centred and sized to about the middle 55% of the screen width
// Damping time constants in seconds (higher = silkier, laggier).
const TAU = { camera: 0.16, turn: 0.35, orbit: 0.09, time: 0.3, cut: 0.4, explode: 0.4, look: 0.25, tint: 0.12, xray: 0.45, slice: 0.4, wet: 0.9, tour: 0.28 };
const THROW = 0.35; // seconds of release velocity the model keeps turning for (inertia)
const LIFT = 0.035; // how high the building floats while turning, as a fraction of its radius
const LOOK = { yaw: 0.07, pitch: 0.035 }; // how far the view leans towards the mouse (radians)
const ZOOM = { near: 0.7, far: 3.8 }; // model radii
const ASIDE = { right: 0.22, up: 0.2 }; // how far the model moves over for the text, share of the screen
const PANELS = 0.31; // share of the width each side panel of the BIM section takes, margin included
const FLAG = 190; // px a label needs to its right; closer to the edge it opens to the left
const FRAME_BUDGET = 11; // milliseconds for one drawing of the opening view; the heaviest views take half as long again

const TOUR_FOV = 62; // wider indoors
const TOUR_ENTER_MS = 2200;
const NEAR = { page: 0.5, tour: 0.06 };
const EXPOSURE = { page: 1.1, tour: 0.9 };

const damp = (dt, tau) => 1 - Math.exp(-dt / tau);

export function createStage(host, { onStatus, onReady, onProgress, onLight, onPick }) {
  const width = () => Math.max(host.clientWidth, 1);
  const height = () => Math.max(host.clientHeight, 1);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  const sharpness = createSharpness(Math.min(window.devicePixelRatio || 1, window.innerWidth < DESKTOP_MIN ? 1.5 : 2));
  renderer.setPixelRatio(sharpness.ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE.page;
  renderer.setClearColor(0x000000, 0); // transparent: the sky and the name show behind the building
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // redrawn only when the sun or the building's parts move
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const sky = new THREE.HemisphereLight(0xffffff, 0x4a4238, 1);
  // Fixed behind the building: lifts its silhouette off the dark page at any hour.
  const rim = new THREE.DirectionalLight(0xbcd0ff, 0.9);
  scene.add(sky, rim, rim.target);

  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, NEAR.page, 600);
  const base = { position: new THREE.Vector3(60, 30, 60), quaternion: new THREE.Quaternion() }; // camera before the mouse lean
  const pivot = new THREE.Group(); // turntable under the building, centred on it
  const sun = new THREE.DirectionalLight(0xffffff, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(window.innerWidth < DESKTOP_MIN ? 1024 : 2048);
  sun.shadow.normalBias = 0.05;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 3;
  pivot.add(sun, sun.target); // the sun belongs to the site, so it turns with it
  scene.add(pivot);

  if (import.meta.env.DEV) {
    window.__three = {
      renderer, scene, camera, THREE,
      // Run frames by hand: a browser that is not in front draws only a few a second.
      step(frames = 60, ms = 33) {
        for (let i = 0; i < frames; i++) {
          cancelAnimationFrame(raf);
          frame(lastFrame + ms);
        }
        lastFrame = 0;
      },
    };
  }

  const uniforms = createUniforms();
  uniforms.uRadius = { value: 1 };
  const groups = {}; // name -> { meshes, lines, uniforms }
  const picking = pickMaterial(uniforms);
  const pickTarget = new THREE.WebGLRenderTarget(1, 1);
  const pickCamera = new THREE.PerspectiveCamera();

  let disposed = false;
  let loaded = false;
  let raf = 0;
  let lastFrame = 0;
  let shadowsDue = false;
  let evenFrame = false;
  let skipped = false;
  let clockwork = 0; // seconds the site has been alive
  let life = null;
  let body = null; // { min, max } of the building itself, for the X-ray's line
  let elements = [];
  let moves = [];
  const centre = new THREE.Vector3();
  let radius = 1;
  let tween = null;
  let follow = null; // { position, quaternion } the camera eases toward while scrolling
  let intro = null; // { start } while the building draws and builds itself
  let drag = null;
  let interactive = false;
  let zoomable = false;
  let inspecting = false; // name the element under the mouse
  let lift = 0;
  let tourWatch = null; // told every frame where the walk is
  let tour = null; // { t, goal, playing, start, from, yaw, pitch } while walking through the building
  let pick = null; // { x, y } pointer position still to look up
  let pickRound = 0; // answers from before the last clearing are out of date
  let lookingUp = false;
  let labels = []; // [{ el, element }] page labels pinned to building elements
  const orbitLeft = { yaw: 0, pitch: 0 }; // drag/keys/throw still to apply, eased out over frames
  const now = { turn: 0, time: STOPS.top.time, explode: 0, xray: 0, slice: TOP, wet: 0, indoors: 0, covered: 0, aside: 0, yaw: 0, pitch: 0 };
  const goal = { ...now };
  const cutBy = { scroll: 0, layers: {} }; // walls peeled off by the page; whole layers switched off

  const cutGoal = (name) => (cutBy.layers[name] ? 1 : CUTAWAY_GROUPS.includes(name) ? cutBy.scroll : 0);

  // ---- Frame ----
  // Ease `now[key]` to `goal[key]`; true while it still moves.
  const settle = (key, dt, tau, rest = 1e-4) => {
    const left = goal[key] - now[key];
    if (!left) return false;
    if (Math.abs(left) < rest) {
      now[key] = goal[key];
      return true;
    }
    now[key] += left * damp(dt, tau);
    return true;
  };
  const settleUniform = (uniform, target, dt, tau) => {
    const left = target - uniform.value;
    if (!left) return false;
    uniform.value = Math.abs(left) < 2e-3 ? target : uniform.value + left * damp(dt, tau);
    return true;
  };

  const path = createTour(TOUR);
  const applyLight = () => {
    const light = lightAt(now.time);
    const rain = 1 - 0.8 * now.wet;
    sun.position.fromArray(light.direction).multiplyScalar(radius * 2.4);
    sun.intensity = light.sun * rain;
    sun.color.setRGB(...light.sunColor);
    sky.intensity = light.sky * (1 - 0.25 * now.wet);
    sky.color.setRGB(...light.skyColor);
    // Walking inside, the walls keep most of the sky out.
    const open = 1 - 0.45 * now.indoors;
    sky.intensity *= open;
    scene.environmentIntensity = (0.2 + 0.3 * light.day) * (1 - 0.35 * now.wet) * open;
    uniforms.uAmbient.value.setScalar(scene.environmentIntensity);
    uniforms.uLamps.value = Math.max(light.lamps, 0.55 * now.wet);
    // The fins on each face close as the sun comes round to it and open as it leaves.
    const around = Math.atan2(light.direction[0], light.direction[2]);
    uniforms.uFins.value.set(Math.max(Math.cos(around), 0), Math.max(Math.sin(around), 0)).multiplyScalar(1.05 * light.day);
    onLight?.(now.time, light);
  };

  const frame = (time) => {
    raf = 0;
    if (disposed) return;
    const took = (time - (lastFrame || time)) / 1000;
    const dt = Math.min(took, 0.1);
    lastFrame = time;
    let moving = false;
    let shadows = false;

    if (tour) {
      walk(time, dt);
      moving = true;
    } else if (tween) {
      const { pose, done } = tween.sample(time);
      base.position.copy(pose.position);
      base.quaternion.copy(pose.quaternion);
      if (done) tween = null;
      moving = true;
    } else if (follow) {
      // Frame-rate independent exponential ease: wheel steps turn into one continuous glide.
      const k = damp(dt, TAU.camera);
      base.position.lerp(follow.position, k);
      base.quaternion.slerp(follow.quaternion, k);
      if (base.position.distanceTo(follow.position) < radius * 1e-4 && base.quaternion.angleTo(follow.quaternion) < 1e-4) {
        base.position.copy(follow.position);
        base.quaternion.copy(follow.quaternion);
        follow = null;
      }
      moving = true;
    }
    if (orbitLeft.yaw || orbitLeft.pitch) {
      const k = damp(dt, TAU.orbit);
      const yaw = orbitLeft.yaw * k, pitch = orbitLeft.pitch * k;
      orbitLeft.yaw -= yaw;
      orbitLeft.pitch -= pitch;
      if (Math.abs(orbitLeft.yaw) + Math.abs(orbitLeft.pitch) < 1e-4) orbitLeft.yaw = orbitLeft.pitch = 0;
      orbit(yaw, pitch);
      moving = true;
    }

    if (loaded) {
      if (intro) {
        const t = time - intro.start;
        uniforms.uDraw.value = easeInOutCubic(t / DRAW_MS);
        uniforms.uReveal.value = Math.min(Math.max((t - DRAW_MS * 0.6) / BUILD_MS, 0), 1);
        if (uniforms.uReveal.value >= 1) intro = null;
        moving = shadows = true;
      }
      if (settle("turn", dt, TAU.turn) || lift > 0) {
        const wanted = Math.min((Math.abs(goal.turn - now.turn) * 2 * Math.PI) / 0.4, 1);
        lift += (wanted - lift) * damp(dt, TAU.turn);
        if (!wanted && lift < 1e-3) lift = 0;
        pivot.rotation.y = now.turn * 2 * Math.PI;
        pivot.position.y = centre.y + lift * LIFT * radius;
        moving = true;
      }
      if (settle("time", dt, TAU.time, 1e-3)) {
        applyLight();
        moving = shadows = true;
      }
      if (settle("explode", dt, TAU.explode, 1e-3)) {
        uniforms.uExplode.value = now.explode;
        moving = shadows = true;
      }
      if (settle("slice", dt, TAU.slice, 5e-3)) {
        uniforms.uSlice.value = now.slice;
        moving = shadows = true;
      }
      if (settle("wet", dt, TAU.wet, 2e-3)) {
        uniforms.uWet.value = now.wet;
        applyLight();
        moving = true;
      }
      if (settle("indoors", dt, TAU.xray, 2e-3)) {
        uniforms.uInside.value = now.indoors;
        renderer.toneMappingExposure = EXPOSURE.page + (EXPOSURE.tour - EXPOSURE.page) * now.indoors;
        applyLight();
        setLens();
        moving = true;
      }
      if (settle("covered", dt, TAU.look, 0.5)) {
        setLens();
        moving = true;
      }
      if (settle("aside", dt, TAU.explode, 1e-3)) {
        setLens();
        moving = true;
      }
      if (settle("xray", dt, TAU.xray, 1e-3)) {
        uniforms.uXray.value = now.xray;
        seeThrough.forEach((mesh) => { mesh.visible = now.xray > 0; });
        moving = true;
      }
      for (const [name, group] of Object.entries(groups)) {
        if (settleUniform(group.uniforms.uCut, cutGoal(name), dt, TAU.cut)) {
          const shown = group.uniforms.uCut.value < 1;
          group.meshes.forEach((mesh) => { mesh.visible = shown; });
          moving = shadows = true;
        }
        if (settleUniform(group.uniforms.uHot, group.hot ? 1 : 0, dt, TAU.tint)) moving = true;
        if (settleUniform(group.uniforms.uDim, group.dim ? 1 : 0, dt, TAU.tint)) moving = true;
      }
    }
    if (settle("yaw", dt, TAU.look, 1e-5)) moving = true;
    if (settle("pitch", dt, TAU.look, 1e-5)) moving = true;

    placeCamera();
    if (loaded) {
      rest(stillReady && !intro && !now.xray && now.slice === TOP && Object.values(groups).every((group) => !group.uniforms.uCut.value));
      clockwork += dt;
      uniforms.uTime.value = clockwork;
      life.update(clockwork, dt);
      if (now.xray > 0) aimXray();
    }
    // Moving shadows are drawn anew every other frame: nobody sees it, and it saves a pass over the model.
    shadowsDue ||= shadows;
    evenFrame = !evenFrame;
    if (shadowsDue && evenFrame) {
      renderer.shadowMap.needsUpdate = true;
      shadowsDue = false;
    }
    // The site never stands still, but a weak device may take every other frame while nothing else moves.
    skipped = sharpness.weak && !moving && !pick && !skipped;
    if (!skipped) renderer.render(scene, camera);
    if (labels.length) placeLabels();
    if (pick && !lookingUp) lookUp();
    if (import.meta.env.DEV) window.__viewerFrames = (window.__viewerFrames ?? 0) + 1;

    // Weak graphics: trade sharpness for smoothness, one step at a time.
    if (loaded && !intro && sharpness.frame(took, drawTime)) sharpen();
    // Continue straight to the next frame: invalidate() would reset dt to 0 and stall every ease.
    if ((moving || loaded) && !raf && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const invalidate = () => {
    if (disposed || document.hidden || raf) return;
    lastFrame = 0; // first frame after idle gets dt = 0, no jump
    raf = requestAnimationFrame(frame);
  };

  // The view leans a little towards the mouse, swinging round the building so it stays framed.
  const swing = new THREE.Quaternion(), tilt = new THREE.Quaternion(), right = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const placeCamera = () => {
    right.set(1, 0, 0).applyQuaternion(base.quaternion);
    swing.setFromAxisAngle(UP, now.yaw).multiply(tilt.setFromAxisAngle(right, now.pitch));
    // Indoors the head turns; outside the whole view swings round the building.
    if (tour) camera.position.copy(base.position);
    else camera.position.copy(base.position).sub(centre).applyQuaternion(swing).add(centre);
    camera.quaternion.copy(swing).multiply(base.quaternion);
    rim.target.position.copy(centre);
    rim.position.set(-0.5, 0.55, -1).applyQuaternion(camera.quaternion).multiplyScalar(radius * 2).add(centre);
  };

  // Controls over the bottom of the canvas: the view is composed for what they leave free, never for less
  // than a third of it.
  const freeHeight = () => Math.max(height() - now.covered, height() / 3);
  // Where the picture starts: the model stands to the right of the text on wide screens, above it on phones.
  const wide = () => window.innerWidth >= DESKTOP_MIN; // as the media queries count: with the scrollbar
  const lensOffset = () => (wide() ? [-width() * ASIDE.right * now.aside, 0] : [0, freeHeight() * ASIDE.up * now.aside]);
  const setLens = () => {
    const w = width(), h = freeHeight();
    camera.aspect = w / h;
    camera.setViewOffset(w, h, ...lensOffset(), w, height());
    // Fit the building to its stage (centre 55% on desktop, full width on mobile); a narrow stage
    // widens the vertical FOV so the building still fits side to side.
    const stageAspect = (wide() ? w * STAGE : w) / h;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * Math.max(1, FIT_ASPECT / stageAspect);
    const fit = Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(halfTan)), 58);
    camera.fov = fit + (TOUR_FOV + (w < h ? 14 : 0) - fit) * now.indoors;
    camera.near = tour || now.indoors > 0.02 ? NEAR.tour : NEAR.page;
    camera.updateProjectionMatrix();
    uniforms.uRatio.value = renderer.getPixelRatio();
    uniforms.uPixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / (h * renderer.getPixelRatio());
  };
  const setSize = () => {
    renderer.setSize(width(), height(), false);
    setLens();
    // Resizing empties the canvas: refill it before the browser paints, or the building blinks.
    if (loaded) {
      placeCamera();
      renderer.render(scene, camera);
      if (labels.length) placeLabels();
    }
  };

  const sharpen = () => {
    renderer.setPixelRatio(sharpness.ratio);
    setSize();
  };
  // Milliseconds one drawing takes, waiting until it is really there. The one before it clears the queue,
  // and at the start sends shapes and pictures to the graphics card.
  const drawTime = (withShadows = false) => {
    const gl = renderer.getContext(), pixel = new Uint8Array(4);
    let start = 0;
    for (let i = 0; i < 2; i++) {
      start = performance.now();
      renderer.shadowMap.needsUpdate ||= withShadows;
      renderer.render(scene, camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    }
    return performance.now() - start;
  };

  // With nothing scanned, sliced or seen through, the simpler shaders do and what is underground stays out.
  let resting = false;
  const rest = (still) => {
    if (still === resting) return;
    resting = still;
    for (const [name, group] of Object.entries(groups)) {
      group.materials.forEach((material) => setStill(material, still));
      if (name === "ground") group.meshes.forEach((mesh) => { mesh.visible = !still && group.uniforms.uCut.value < 1; });
    }
  };

  // The X-ray's line sweeps from the building's right edge to its left, wherever they are on screen.
  const corner = new THREE.Vector3();
  const aimXray = () => {
    let left = Infinity, right = -Infinity;
    pivot.updateMatrixWorld();
    for (let i = 0; i < 8; i++) {
      corner.set(...[0, 1, 2].map((k) => ((i >> k) & 1 ? body.max[k] : body.min[k]))).sub(centre);
      pivot.localToWorld(corner).applyMatrix4(camera.matrixWorldInverse);
      if (corner.z > -camera.near) { // a corner behind the camera: use the whole screen
        left = 0;
        right = width();
        break;
      }
      const x = (corner.applyMatrix4(camera.projectionMatrix).x * 0.5 + 0.5) * width();
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
    const room = 24; // px clear of the building at either end
    left += (Math.min(left, 0) - left) * Math.max(now.xray * 2 - 1, 0); // past halfway it heads for the edge of the screen
    const x = right + room - (right - left + 2 * room) * now.xray;
    uniforms.uXrayX.value = x * renderer.getPixelRatio();
  };

  // ---- Walking through the building ----
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), facing = new THREE.Quaternion(), facingMatrix = new THREE.Matrix4();
  const inWorld = (target, [x, y, z]) => pivot.localToWorld(target.set(x, y, z).sub(centre));
  const walk = (time, dt) => {
    if (tour.playing) {
      tour.goal = Math.min(tour.goal + dt / path.seconds, 1);
      if (tour.goal >= 1) tour.playing = false;
    }
    tour.t += (tour.goal - tour.t) * damp(dt, TAU.tour);
    // Looking round with the mouse holds while standing still and eases back once the walk goes on.
    if (tour.playing && !drag) {
      tour.yaw -= tour.yaw * damp(dt, 1.4);
      tour.pitch -= tour.pitch * damp(dt, 1.4);
    }
    tour.lookYaw += (tour.yaw - tour.lookYaw) * damp(dt, TAU.orbit);
    tour.lookPitch += (tour.pitch - tour.lookPitch) * damp(dt, TAU.orbit);
    const at = path.at(tour.t);
    pivot.updateMatrixWorld();
    inWorld(eye, at.eye);
    inWorld(aim, at.look);
    facing.setFromRotationMatrix(facingMatrix.lookAt(eye, aim, UP));
    facing.premultiply(tilt.setFromAxisAngle(UP, tour.lookYaw)).multiply(tilt.setFromAxisAngle(right.set(1, 0, 0), tour.lookPitch));
    const k = easeInOutCubic(Math.min((time - tour.start) / TOUR_ENTER_MS, 1));
    base.position.lerpVectors(tour.from.position, eye, k);
    base.quaternion.slerpQuaternions(tour.from.quaternion, facing, k);
    tourWatch?.({ t: tour.t, room: at.room, playing: tour.playing });
  };

  // ---- Labels pinned to elements, and the element under the pointer ----
  const spot = new THREE.Vector3();
  const onScreen = (id) => {
    const { min, max } = elements[id];
    const { move, order } = moves[id];
    const k = stagger(now.explode, order);
    spot.set((min[0] + max[0]) / 2, max[1], (min[2] + max[2]) / 2);
    spot.set(spot.x + move[0] * k, spot.y + move[1] * k, spot.z + move[2] * k).sub(centre);
    pivot.localToWorld(spot).project(camera);
    return [(spot.x * 0.5 + 0.5) * width(), (0.5 - spot.y * 0.5) * height()];
  };
  const placeLabels = () => {
    pivot.updateMatrixWorld();
    const left = zoomable ? 0 : width() * PANELS;
    const right = width() - left;
    for (const { el, element } of labels) {
      const [x, y] = onScreen(element);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.toggleAttribute("data-out", x < left || x > right); // behind a panel
      el.toggleAttribute("data-flip", x > right - FLAG);
    }
  };

  const pixel = new Uint8Array(4);
  const lookUp = () => {
    const { x, y } = pick, round = pickRound;
    pick = null;
    lookingUp = true;
    pickCamera.copy(camera);
    pickCamera.layers.set(1);
    const [left, top] = lensOffset();
    pickCamera.setViewOffset(width(), freeHeight(), x + left, y + top, 1, 1);
    picking.uniforms.uThrough.value = now.xray > 0 && x * renderer.getPixelRatio() > uniforms.uXrayX.value;
    const shadowUpdate = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    scene.overrideMaterial = picking;
    renderer.setRenderTarget(pickTarget);
    renderer.clear();
    renderer.render(scene, pickCamera);
    renderer.setRenderTarget(null);
    scene.overrideMaterial = null;
    renderer.shadowMap.needsUpdate = shadowUpdate;
    renderer.readRenderTargetPixelsAsync(pickTarget, 0, 0, 1, 1, pixel).then(() => {
      lookingUp = false;
      if (disposed || !inspecting || round !== pickRound) return;
      const id = pixel[3] ? pixel[0] * 256 + pixel[1] - 1 : -1;
      showPick(id, x, y);
      if (pick) invalidate();
    }, () => { lookingUp = false; });
  };
  const showPick = (id, x, y) => {
    if (uniforms.uPick.value !== id) {
      uniforms.uPick.value = id;
      invalidate();
    }
    onPick?.(id < 0 ? null : { ...elements[id], id, x, y });
  };
  const clearPick = () => {
    pick = null;
    pickRound++;
    showPick(-1);
  };

  // ---- Camera ----
  const poseOfOrbit = (params) => {
    const pose = orbitPose(centre, radius, params);
    return { position: new THREE.Vector3().fromArray(pose.position), quaternion: new THREE.Quaternion().fromArray(pose.quaternion) };
  };
  // Tween around the building (not a straight line through it), aiming at its centre the whole way.
  const orbitTween = (toParams, duration, start) => {
    const fromParams = orbitParamsOf(base.position, centre, radius);
    const fromQuaternion = base.quaternion.clone();
    return {
      sample(time) {
        const t = Math.min(Math.max((time - start) / duration, 0), 1);
        const k = easeInOutCubic(t);
        const pose = poseOfOrbit(blendOrbit(fromParams, toParams, k));
        // Ease from wherever the camera was looking into looking at the building.
        return { pose: { position: pose.position, quaternion: fromQuaternion.clone().slerp(pose.quaternion, k) }, done: t >= 1 };
      },
    };
  };

  // Orbit around the point the current view looks at.
  const orbit = (yaw, pitch) => {
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(base.quaternion);
    const reach = Math.max(8, centre.clone().sub(base.position).dot(forward));
    const target = base.position.clone().add(forward.multiplyScalar(reach));
    const offset = base.position.clone().sub(target).applyAxisAngle(UP, yaw);
    const tilted = offset.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(base.quaternion), pitch);
    const elevation = Math.asin(tilted.y / tilted.length());
    if (elevation > 0.05 && elevation < 1.35) offset.copy(tilted);
    base.position.copy(target).add(offset);
    base.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(base.position, target, UP));
  };
  // Queue a turn; the frame loop eases it in, so drags and throws glide instead of snapping.
  const nudge = (yaw, pitch) => {
    tween = null;
    follow = null;
    orbitLeft.yaw += yaw;
    orbitLeft.pitch += pitch;
    invalidate();
  };
  const zoom = (factor) => {
    const from = follow ?? { position: base.position.clone(), quaternion: base.quaternion.clone() };
    const offset = from.position.clone().sub(centre);
    offset.setLength(THREE.MathUtils.clamp(offset.length() * factor, radius * ZOOM.near, radius * ZOOM.far));
    tween = null;
    follow = { position: offset.add(centre), quaternion: from.quaternion.clone() };
    invalidate();
  };

  // Going along the walk by hand stops it walking by itself.
  const scrub = (t) => {
    if (!tour) return;
    tour.playing = false;
    tour.goal = Math.min(Math.max(t, 0), 1);
  };

  // ---- Input ----
  const onPointerDown = (event) => {
    if (!interactive || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (drag) { // second finger: pinch to zoom
      if (zoomable) drag.other = { id: event.pointerId, x: event.clientX, y: event.clientY };
      return;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, type: event.pointerType, moves: [] };
    host.setPointerCapture(event.pointerId);
    clearPick();
  };
  const onPointerMove = (event) => {
    if (!drag) {
      if (inspecting && event.pointerType === "mouse") {
        const box = host.getBoundingClientRect();
        pick = { x: event.clientX - box.left, y: event.clientY - box.top };
        invalidate();
      }
      return;
    }
    if (drag.other) {
      const finger = event.pointerId === drag.id ? drag : event.pointerId === drag.other.id ? drag.other : null;
      if (!finger) return;
      const before = Math.hypot(drag.x - drag.other.x, drag.y - drag.other.y);
      finger.x = event.clientX;
      finger.y = event.clientY;
      zoom(before / Math.max(Math.hypot(drag.x - drag.other.x, drag.y - drag.other.y), 1));
      return;
    }
    if (event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    // On the page a finger moving up or down scrolls, so touch only turns the model sideways there.
    if (tour) { // look around
      tour.yaw += dx * 0.004;
      tour.pitch = THREE.MathUtils.clamp(tour.pitch + dy * 0.003, -1, 1);
      return;
    }
    const yaw = -dx * 0.005, pitch = drag.type === "mouse" || zoomable ? -dy * 0.004 : 0;
    const time = performance.now();
    drag.moves = drag.moves.filter((m) => time - m.t < 100).concat({ t: time, yaw, pitch });
    nudge(yaw, pitch);
  };
  const endDrag = (event) => {
    if (drag?.other && (event.pointerId === drag.id || event.pointerId === drag.other.id)) {
      drag = null;
      return;
    }
    if (drag?.id !== event.pointerId) return;
    // Throw: keep turning with the last 100 ms of pointer speed, then glide to a stop.
    const time = performance.now();
    const recent = drag.moves.filter((m) => time - m.t < 100);
    if (recent.length > 1) {
      const span = Math.max(time - recent[0].t, 16) / 1000;
      const sum = recent.reduce((acc, m) => [acc[0] + m.yaw, acc[1] + m.pitch], [0, 0]);
      nudge((sum[0] / span) * THROW, (sum[1] / span) * THROW);
    }
    drag = null;
  };
  const onWheel = (event) => {
    if (tour) {
      event.preventDefault();
      scrub(tour.goal + event.deltaY * 0.00009);
      return;
    }
    if (!zoomable) return;
    event.preventDefault();
    zoom(Math.exp(event.deltaY * 0.0012));
  };
  const onKeyDown = (event) => {
    if (!interactive || event.ctrlKey || event.metaKey || event.altKey) return; // the browser's own: page zoom, back
    if (tour) {
      const stride = { ArrowUp: 0.012, ArrowRight: 0.012, ArrowDown: -0.012, ArrowLeft: -0.012 }[event.key];
      if (!stride) return;
      event.preventDefault();
      scrub(tour.goal + stride);
      return;
    }
    const step = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[event.key];
    const scale = { "+": 0.88, "=": 0.88, "-": 1.14 }[event.key];
    if (step) nudge(step[0], step[1]);
    else if (scale && zoomable) zoom(scale);
    else return;
    event.preventDefault();
  };
  const onLook = (event) => {
    if (event.pointerType !== "mouse" || drag) return;
    goal.yaw = -(event.clientX / window.innerWidth - 0.5) * 2 * LOOK.yaw;
    goal.pitch = -(event.clientY / window.innerHeight - 0.5) * 2 * LOOK.pitch;
    invalidate();
  };
  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else invalidate();
  };
  const onContextLost = (event) => {
    event.preventDefault();
    console.error("3D view lost its WebGL context");
    onStatus("failed");
  };

  host.addEventListener("pointerdown", onPointerDown);
  host.addEventListener("pointermove", onPointerMove);
  host.addEventListener("pointerup", endDrag);
  host.addEventListener("pointercancel", endDrag);
  host.addEventListener("pointerleave", clearPick);
  host.addEventListener("wheel", onWheel, { passive: false });
  host.addEventListener("keydown", onKeyDown);
  window.addEventListener("pointermove", onLook, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  const resizeObserver = new ResizeObserver(setSize);
  resizeObserver.observe(host);

  // ---- Model ----
  const textures = [];
  const seeThrough = []; // ghost concrete and reinforcement: only drawn while the X-ray is on
  const geometryOf = (part) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(part.position, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(part.normal, 4, true));
    geometry.setAttribute("uv", new THREE.BufferAttribute(part.uv, 2));
    geometry.setAttribute("aTint", new THREE.BufferAttribute(part.tint, 4, true));
    geometry.setAttribute("aElement", new THREE.BufferAttribute(part.element, 2));
    geometry.setAttribute("aMove", new THREE.BufferAttribute(part.move ?? new Float32Array(part.position.length / 3 * 4), 4));
    geometry.setIndex(new THREE.BufferAttribute(part.index, 1));
    return geometry;
  };

  const build = (parts) => {
    ({ elements, moves } = parts);
    const surfaces = Object.fromEntries(parts.surfaces.map((surface) => [surface.name, { metres: surface.metres, texture: surfaceTexture(surface) }]));
    const pictures = { screens: screensTexture(), leaf: leafTexture() };
    textures.push(...Object.values(surfaces).map(({ texture }) => texture), ...Object.values(pictures));

    const solid = elements.filter((e) => ["frame", "slab", "envelope", "facade", "core"].includes(e.layer));
    body = solid.reduce(
      (box, e) => ({ min: box.min.map((v, i) => Math.min(v, e.min[i])), max: box.max.map((v, i) => Math.max(v, e.max[i])) }),
      { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] },
    );
    body.min[1] = 0;
    centre.fromArray(middle(body));
    radius = Math.hypot(...body.max.map((v, i) => (v - body.min[i]) / 2));
    uniforms.uCentre.value.copy(centre);
    uniforms.uRadius.value = radius;

    const site = new THREE.Group();
    site.position.copy(centre).negate();
    const groupOf = (name) => (groups[name] ??= { meshes: [], materials: [], uniforms: { ...uniforms, ...createGroupUniforms(name) }, hot: false, dim: false });
    const add = (group, mesh) => {
      mesh.frustumCulled = false; // shapes move in the shader, so the boxes three.js would cull by are wrong
      group.meshes.push(mesh);
      site.add(mesh);
      return mesh;
    };
    for (const part of parts.meshes) {
      const { layer, material: kind } = part;
      const group = groupOf(layer);
      const options = { kind, layer, surfaces, pictures };
      const mesh = add(group, new THREE.Mesh(geometryOf(part), buildingMaterial(group.uniforms, options)));
      group.materials.push(mesh.material);
      // Rooms are lit in the shader; their furniture would only cost time in the shadow pass.
      mesh.castShadow = castsShadow(kind) && !["interior", "ground"].includes(layer);
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = shadowMaterial(group.uniforms, options);
      if (layer !== "site") mesh.layers.enable(1); // can be pointed at
      mesh.onBeforeRender = (_r, _s, _c, _g, material) => {
        if (material !== picking) return;
        picking.uniforms.uHidden.value = hiddenByXray(layer);
        picking.uniformsNeedUpdate = true;
      };
      if (!GHOSTS.includes(layer) || kind === "leaf") continue;
      const ghost = new THREE.Mesh(mesh.geometry, ghostMaterial(group.uniforms));
      ghost.frustumCulled = false;
      ghost.visible = false;
      ghost.renderOrder = 2;
      seeThrough.push(ghost);
      site.add(ghost);
    }
    for (const { layer, count, from, to, bar, move } of parts.steel) {
      const rod = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).translate(0, 0.5, 0);
      const bars = new THREE.InstancedBufferGeometry();
      bars.setAttribute("position", rod.attributes.position);
      bars.setIndex(rod.index);
      for (const [name, data, size] of [["aFrom", from, 3], ["aTo", to, 3], ["aBar", bar, 2], ["aMove", move, 4]]) {
        bars.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
      }
      bars.instanceCount = count;
      const mesh = new THREE.Mesh(bars, steelMaterial(groupOf(layer).uniforms));
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.renderOrder = 1;
      seeThrough.push(mesh);
      site.add(mesh);
    }
    for (const { layer, position } of parts.edges) {
      const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(position, 3)), lineMaterial(groupOf(layer).uniforms));
      lines.frustumCulled = false;
      site.add(lines);
    }

    life = createLife({
      uniforms: groupOf("life").uniforms,
      meshOf(part, { count, walker = false, gait, move, layer = "life" }) {
        const group = groupOf(layer), geometry = geometryOf(part);
        if (gait) geometry.setAttribute("aGait", gait);
        if (move) geometry.setAttribute("aMove", move);
        const mesh = new THREE.InstancedMesh(geometry, buildingMaterial(group.uniforms, { kind: part.material, layer, walker, surfaces, pictures }), count);
        mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // every instance can be painted
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        group.meshes.push(mesh);
        group.materials.push(mesh.material);
        return mesh;
      },
    });
    site.add(life.root);

    pivot.position.copy(centre);
    pivot.add(site);

    const reach = radius * 1.55;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: radius * 0.5, far: radius * 4.4 });
    sun.shadow.camera.updateProjectionMatrix();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(radius * 12, radius * 12).rotateX(-Math.PI / 2), floorMaterial(uniforms));
    floor.position.set(centre.x, -0.36, centre.z);
    floor.renderOrder = -1;
    scene.add(floor);
    applyLight();
  };

  // Shaders the opening does not need: the still views' and the X-ray's. A few at a time while the
  // building draws itself, so nothing stutters later on.
  let stillReady = false;
  const warmUp = async () => {
    const programs = [];
    const pause = () => new Promise((resolve) => { window.setTimeout(resolve, 60); });
    for (const mesh of seeThrough) {
      if (disposed) return;
      mesh.visible = true;
      try {
        renderer.compile(mesh, camera, scene);
      } finally {
        mesh.visible = now.xray > 0;
      }
    }
    const kinds = new Map(); // one mesh for each different shader is enough
    for (const { meshes } of Object.values(groups)) {
      for (const mesh of meshes) kinds.set(`${mesh.isInstancedMesh} ${mesh.material.userData.below} ${Object.keys(mesh.material.defines)}`, mesh);
    }
    for (const mesh of kinds.values()) {
      await pause();
      if (disposed) return;
      setStill(mesh.material, true);
      try {
        renderer.compile(mesh, camera, scene);
        programs.push(renderer.properties.get(mesh.material).currentProgram);
      } finally {
        setStill(mesh.material, false);
      }
    }
    while (!disposed && !programs.every((program) => program.isReady())) await pause();
    stillReady = true;
  };

  // Before anything shows: draw the finished building, time it, and start with as many pixels as this
  // device can keep moving.
  const fitToDevice = () => {
    uniforms.uReveal.value = 1;
    const took = drawTime(true);
    uniforms.uReveal.value = 0;
    if (took > FRAME_BUDGET) {
      sharpness.ratio = Math.max(sharpness.ratio * Math.sqrt(FRAME_BUDGET / took), 0.8);
      sharpen();
    }
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  };

  const fail = (error) => {
    if (disposed) return;
    console.error("3D model failed to build:", error);
    onStatus("failed");
  };
  const load = async () => {
    onProgress?.(0.3);
    const data = await model;
    if (disposed) return;
    onProgress?.(0.75);
    build(data);
    const first = poseOfOrbit(ORBIT_VIEWS.Intro);
    base.position.copy(first.position);
    base.quaternion.copy(first.quaternion);
    placeCamera();
    setSize();
    life.update(0, 0);
    await renderer.compileAsync(scene, camera);
    if (disposed) return;
    fitToDevice();
    onProgress?.(1);
    loaded = true;
    performance.mark("model ready");
    intro = { start: performance.now() };
    onStatus("ready");
    onReady(data.total);
    invalidate();
    // The building is on screen by now: without these it only stutters a little more.
    warmUp().catch((error) => console.error("3D shaders could not be prepared:", error));
  };
  setSize();
  load().catch(fail);

  return {
    // Glide to a named view.
    goToView(name, { duration = TWEEN_MS } = {}) {
      follow = null;
      orbitLeft.yaw = orbitLeft.pitch = 0;
      tween = orbitTween(ORBIT_VIEWS[name], duration, performance.now());
      invalidate();
    },
    // Tween round the building to a stop; the first call swoops in while the building draws itself.
    flyTo(stop, duration = FLY_IN_MS) {
      follow = null;
      orbitLeft.yaw = orbitLeft.pitch = 0;
      tween = orbitTween(orbitOfStop(stop), duration, performance.now());
      invalidate();
    },
    // Scroll-linked: head for this blend of stops. `camera: false` leaves the view to the visitor.
    followStop(stop, { camera: moveCamera = true } = {}) {
      goal.turn = stop.turn;
      goal.time = stop.time;
      goal.explode = stop.explode;
      goal.xray = stop.xray;
      goal.slice = stop.slice;
      goal.aside = stop.aside;
      cutBy.scroll = stop.cut;
      if (moveCamera && loaded) {
        tween = null;
        orbitLeft.yaw = orbitLeft.pitch = 0;
        follow = poseOfOrbit(orbitOfStop(stop));
      }
      invalidate();
    },
    setCut(amount) {
      cutBy.scroll = amount;
      invalidate();
    },
    setExplode(amount) {
      goal.explode = amount;
      invalidate();
    },
    // 0 off, 1 the whole building: concrete turns to a ghost and the steel inside it shows.
    setXray(amount) {
      goal.xray = amount;
      invalidate();
    },
    // Height (metres above ground) everything is cut off at; TOP leaves it whole.
    setSlice(height) {
      goal.slice = height;
      invalidate();
    },
    setRain(on) {
      goal.wet = on ? 1 : 0;
      invalidate();
    },
    // Walk through the building, starting outside. Ends when `on` is false; the caller moves the camera on.
    setTour(on) {
      if (!on) {
        tour = null;
        goal.indoors = 0;
        return;
      }
      follow = tween = null;
      orbitLeft.yaw = orbitLeft.pitch = 0;
      goal.turn = Math.round(goal.turn);
      goal.indoors = 1;
      tour = {
        t: 0, goal: 0, playing: true, start: performance.now(), yaw: 0, pitch: 0, lookYaw: 0, lookPitch: 0,
        from: { position: base.position.clone(), quaternion: base.quaternion.clone() },
      };
      setLens();
      invalidate();
    },
    scrubTour: scrub,
    playTour(on) {
      if (!tour) return;
      if (on && tour.goal >= 1) tour.t = tour.goal = 0;
      tour.playing = on;
    },
    watchTour(watcher) {
      tourWatch = watcher;
      invalidate();
    },
    setTime(hour) {
      goal.time = hour;
      invalidate();
    },
    setLayerVisible(name, on) {
      cutBy.layers[name] = !on;
      invalidate();
    },
    // Pick out some groups and step the rest back; null puts everything back.
    highlight(names) {
      for (const [name, group] of Object.entries(groups)) {
        group.hot = Boolean(names?.includes(name));
        group.dim = Boolean(names && !group.hot);
      }
      invalidate();
    },
    // items: [{ el, match }]; match picks the element the label is pinned to.
    setLabels(items) {
      labels = items
        .map(({ el, match }) => ({ el, element: elements.findIndex(match) }))
        .filter(({ element }) => element >= 0);
      invalidate();
    },
    setInteractive(on) {
      interactive = on;
      if (!on) drag = null;
    },
    setCovered(pixels) {
      goal.covered = pixels;
      invalidate();
    },
    setZoomable(on) {
      zoomable = on;
    },
    setInspecting(on) {
      inspecting = on;
      if (!on) clearPick();
    },
    zoom,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      host.removeEventListener("pointerdown", onPointerDown);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerup", endDrag);
      host.removeEventListener("pointercancel", endDrag);
      host.removeEventListener("pointerleave", clearPick);
      host.removeEventListener("wheel", onWheel);
      host.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointermove", onLook);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      // Meshes and lines alike: anything holding GPU geometry or materials.
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        obj.customDepthMaterial?.dispose();
        for (const material of [obj.material].flat()) {
          if (!material) continue;
          material.dispose();
        }
      });
      textures.forEach((texture) => texture.dispose());
      sun.shadow.dispose();
      picking.dispose();
      pickTarget.dispose();
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
