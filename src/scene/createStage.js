// The 3D stage behind the page: loads the building and draws a frame only while something moves.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  buildingMaterial, createGroupUniforms, createUniforms, floorMaterial, lineMaterial, pickMaterial, shadowMaterial,
} from "./buildingMaterials.js";
import { createTween } from "./cameraTween.js";
import { easeInOutCubic } from "./easing.js";
import { middle, moveFor, stagger } from "./explode.js";
import { ORBIT_VIEWS, blendOrbit, orbitParamsOf, orbitPose } from "./orbitViews.js";
import { STOPS, orbitOfStop } from "./stops.js";
import { lightAt } from "./sun.js";

const MODEL_URL = "/models/building.glb";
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
const TAU = { camera: 0.16, turn: 0.35, orbit: 0.09, time: 0.3, cut: 0.4, explode: 0.4, look: 0.25, tint: 0.12 };
const THROW = 0.35; // seconds of release velocity the model keeps turning for (inertia)
const LIFT = 0.035; // how high the building floats while turning, as a fraction of its radius
const LOOK = { yaw: 0.07, pitch: 0.035 }; // how far the view leans towards the mouse (radians)
const ZOOM = { near: 0.7, far: 3.2 }; // model radii
const PANELS = 0.31; // share of the width each side panel of the BIM section takes, margin included
const FLAG = 190; // px a label needs to its right; closer to the edge it opens to the left
const SLOW_FRAME = 1 / 38; // seconds; steadily slower than this and the picture gives up some sharpness

const damp = (dt, tau) => 1 - Math.exp(-dt / tau);

export function createStage(host, { onStatus, onReady, onProgress, onLight, onPick }) {
  const width = () => Math.max(host.clientWidth, 1);
  const height = () => Math.max(host.clientHeight, 1);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < DESKTOP_MIN ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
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

  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.5, 600);
  const base = { position: new THREE.Vector3(60, 30, 60), quaternion: new THREE.Quaternion() }; // camera before the mouse lean
  const pivot = new THREE.Group(); // turntable under the building, centred on it
  const sun = new THREE.DirectionalLight(0xffffff, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(window.innerWidth < DESKTOP_MIN ? 1024 : 2048);
  sun.shadow.normalBias = 0.06;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 3;
  pivot.add(sun, sun.target); // the sun belongs to the site, so it turns with it
  scene.add(pivot);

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
  let slowFrames = 0;
  let views = {};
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
  let pick = null; // { x, y } pointer position still to look up
  let lookingUp = false;
  let labels = []; // [{ el, element }] page labels pinned to building elements
  const orbitLeft = { yaw: 0, pitch: 0 }; // drag/keys/throw still to apply, eased out over frames
  const now = { turn: 0, time: STOPS.top.time, explode: 0, yaw: 0, pitch: 0 };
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

  const applyLight = () => {
    const light = lightAt(now.time);
    sun.position.fromArray(light.direction).multiplyScalar(radius * 2.4);
    sun.intensity = light.sun;
    sun.color.setRGB(...light.sunColor);
    sky.intensity = light.sky;
    sky.color.setRGB(...light.skyColor);
    scene.environmentIntensity = 0.18 + 0.27 * light.day;
    uniforms.uLamps.value = light.lamps;
    onLight?.(now.time, light);
  };

  const frame = (time) => {
    raf = 0;
    if (disposed) return;
    const dt = Math.min((time - (lastFrame || time)) / 1000, 0.1);
    lastFrame = time;
    let moving = false;
    let shadows = false;

    if (tween) {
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
    if (shadows) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    if (labels.length) placeLabels();
    if (pick && !lookingUp) lookUp();
    if (import.meta.env.DEV) window.__viewerFrames = (window.__viewerFrames ?? 0) + 1;

    // Weak graphics: trade sharpness for smoothness, one step at a time.
    if (dt > SLOW_FRAME && dt < 0.1 && !intro) slowFrames++;
    else if (slowFrames) slowFrames--;
    if (slowFrames > 20 && renderer.getPixelRatio() > 0.8) {
      slowFrames = 0;
      renderer.setPixelRatio(Math.max(renderer.getPixelRatio() * 0.8, 0.8));
      setSize();
    }
    // Continue straight to the next frame: invalidate() would reset dt to 0 and stall every ease.
    if (moving && !raf && !document.hidden) raf = requestAnimationFrame(frame);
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
    camera.position.copy(base.position).sub(centre).applyQuaternion(swing).add(centre);
    camera.quaternion.copy(swing).multiply(base.quaternion);
    rim.target.position.copy(centre);
    rim.position.set(-0.5, 0.55, -1).applyQuaternion(camera.quaternion).multiplyScalar(radius * 2).add(centre);
  };

  const setSize = () => {
    const w = width(), h = height();
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the building to its stage (centre 55% on desktop, full width on mobile); a narrow stage
    // widens the vertical FOV so the building still fits side to side.
    const stageAspect = (w >= DESKTOP_MIN ? w * STAGE : w) / h;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * Math.max(1, FIT_ASPECT / stageAspect);
    camera.fov = Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(halfTan)), 58);
    camera.updateProjectionMatrix();
    // Resizing empties the canvas: refill it before the browser paints, or the building blinks.
    if (loaded) {
      placeCamera();
      renderer.render(scene, camera);
      if (labels.length) placeLabels();
    }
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
    const { x, y } = pick;
    pick = null;
    lookingUp = true;
    pickCamera.copy(camera);
    pickCamera.layers.set(1);
    pickCamera.setViewOffset(width(), height(), x, y, 1, 1);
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
      if (disposed || !inspecting) return;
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

  // ---- Camera ----
  const poseOf = (name) => {
    const v = views[name];
    return v && { position: new THREE.Vector3().fromArray(v.position), quaternion: new THREE.Quaternion().fromArray(v.quaternion) };
  };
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

  // ---- Input ----
  const onPointerDown = (event) => {
    if (!interactive || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (drag) { // second finger: pinch to zoom
      if (zoomable) drag.other = { id: event.pointerId, x: event.clientX, y: event.clientY };
      return;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, type: event.pointerType, moves: [] };
    host.setPointerCapture(event.pointerId);
    showPick(-1);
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
  const onPointerLeave = () => {
    pick = null;
    showPick(-1);
  };
  const onWheel = (event) => {
    if (!zoomable) return;
    event.preventDefault();
    zoom(Math.exp(event.deltaY * 0.0012));
  };
  const onKeyDown = (event) => {
    if (!interactive) return;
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
  host.addEventListener("pointerleave", onPointerLeave);
  host.addEventListener("wheel", onWheel, { passive: false });
  host.addEventListener("keydown", onKeyDown);
  window.addEventListener("pointermove", onLook, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  const resizeObserver = new ResizeObserver(setSize);
  resizeObserver.observe(host);

  // ---- Model ----
  // Positions and normals in plain model metres, so shaders can reason in heights and offsets.
  const flatGeometry = (mesh, toModel) => {
    const source = mesh.geometry;
    const count = source.attributes.position.count;
    const geometry = new THREE.BufferGeometry();
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(toModel);
    const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
    const move = new Float32Array(count * 4), element = new Float32Array(count * 2);
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(source.attributes.position, i).applyMatrix4(toModel).toArray(position, i * 3);
      if (source.attributes.normal) v.fromBufferAttribute(source.attributes.normal, i).applyMatrix3(normalMatrix).normalize().toArray(normal, i * 3);
      const id = Math.round(source.attributes._element?.getX(i) ?? 0);
      const entry = moves[id];
      if (!entry) continue;
      move.set(entry.move, i * 4);
      move[i * 4 + 3] = entry.order;
      element[i * 2] = id;
      element[i * 2 + 1] = entry.lamp;
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
    if (source.attributes.uv) geometry.setAttribute("uv", source.attributes.uv);
    geometry.setAttribute("aMove", new THREE.BufferAttribute(move, 4));
    geometry.setAttribute("aElement", new THREE.BufferAttribute(element, 2));
    const index = source.index.clone();
    if (toModel.determinant() < 0) { // mirrored parts: turn their triangles the right way round again
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i);
        index.setX(i, index.getX(i + 1));
        index.setX(i + 1, a);
      }
    }
    geometry.setIndex(index);
    if (!source.attributes.normal) geometry.computeVertexNormals();
    return geometry;
  };

  const build = (gltf) => {
    const model = gltf.scene;
    views = { ...model.userData.views };
    elements = model.userData.elements ?? [];
    model.updateMatrixWorld(true);

    const body = elements.filter((e) => ["frame", "slab", "envelope", "roof"].includes(e.category));
    const plan = body.reduce(
      (box, e) => ({ min: box.min.map((v, i) => Math.min(v, e.min[i])), max: box.max.map((v, i) => Math.max(v, e.max[i])) }),
      { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] },
    );
    moves = elements.map((e, id) => {
      const lead = elements[e.host] ?? e; // windows leave with their wall panel
      const glazed = /Windows|Facade glass|Layer0/.test(e.tag);
      // Offices: most windows lit, a few dark, none quite the same.
      const lamp = glazed ? (Math.abs(Math.sin(id * 12.9898) * 43758.5453) % 1) : 0;
      return { ...moveFor(lead, plan), lamp: lamp < 0.2 ? 0 : 0.35 + 0.65 * lamp };
    });

    centre.fromArray(middle(plan));
    const bounds = new THREE.Box3().setFromObject(model);
    radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
    uniforms.uCentre.value.copy(centre);
    uniforms.uRadius.value = radius;
    for (const [name, params] of Object.entries(ORBIT_VIEWS)) views[name] = orbitPose(centre, radius, params);

    const body3d = new THREE.Group();
    body3d.position.copy(centre).negate();
    for (const source of model.children) {
      const name = source.name;
      const own = { ...uniforms, ...createGroupUniforms() };
      const group = { meshes: [], uniforms: own, hot: false, dim: false };
      groups[name] = group;
      const site = name === "site";
      const shade = shadowMaterial(own, { site });
      const copies = new Map();
      source.traverse((obj) => {
        if (!obj.isMesh) return;
        const lit = !site && /glass/i.test(obj.material.name);
        if (!copies.has(obj.material)) copies.set(obj.material, buildingMaterial(obj.material, own, { site, lit }));
        const mesh = new THREE.Mesh(flatGeometry(obj, obj.matrixWorld), copies.get(obj.material));
        const seeThrough = mesh.material.transparent;
        const triangles = mesh.geometry.index.count / 3;
        mesh.castShadow = !seeThrough && triangles < 10000;
        mesh.receiveShadow = true;
        mesh.customDepthMaterial = shade;
        if (!site) mesh.layers.enable(1); // can be pointed at
        // Elements move in the shader, so the boxes three.js would cull by are wrong.
        mesh.frustumCulled = false;
        group.meshes.push(mesh);
        body3d.add(mesh);
        // Edges of the building itself; bought-in parts are too fine to read as lines.
        if (!site && !seeThrough && triangles < 7000 && name !== "services") {
          const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), lineMaterial(own));
          lines.frustumCulled = false;
          body3d.add(lines);
        }
      });
    }
    pivot.position.copy(centre);
    pivot.add(body3d);

    const reach = radius * 1.15;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: radius, far: radius * 4 });
    sun.shadow.camera.updateProjectionMatrix();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(radius * 12, radius * 12).rotateX(-Math.PI / 2), floorMaterial(uniforms));
    floor.position.set(centre.x, bounds.min.y - 0.05, centre.z);
    floor.renderOrder = -1;
    scene.add(floor);
    applyLight();
  };

  const load = () => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      MODEL_URL,
      async (gltf) => {
        if (disposed) return;
        build(gltf);
        const first = poseOfOrbit(ORBIT_VIEWS.Intro);
        base.position.copy(first.position);
        base.quaternion.copy(first.quaternion);
        placeCamera();
        setSize();
        // Build the shaders before showing anything, so the opening animation starts smooth.
        await renderer.compileAsync(scene, camera);
        if (disposed) return;
        loaded = true;
        intro = { start: performance.now() };
        onStatus("ready");
        onReady();
        invalidate();
      },
      (event) => event.total && onProgress?.(Math.min(event.loaded / event.total, 1)),
      (error) => {
        if (disposed) return;
        console.error("3D model failed to load:", error);
        onStatus("failed");
      },
    );
  };
  const idle = window.requestIdleCallback ? window.requestIdleCallback(load, { timeout: 1500 }) : window.setTimeout(load, 200);
  setSize();

  return {
    // Glide to a named view. SketchUp scenes and orbit views both work.
    goToView(name, { duration = TWEEN_MS } = {}) {
      const target = poseOf(name);
      if (!target) {
        if (import.meta.env.DEV && loaded) console.warn(`Unknown view "${name}"`);
        return;
      }
      follow = null;
      orbitLeft.yaw = orbitLeft.pitch = 0;
      tween = ORBIT_VIEWS[name]
        ? orbitTween(ORBIT_VIEWS[name], duration, performance.now())
        : createTween({ position: base.position, quaternion: base.quaternion }, target, duration, performance.now());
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
    // items: [{ el, match }]; match picks the element (from the glb list) the label is pinned to.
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
    setZoomable(on) {
      zoomable = on;
    },
    setInspecting(on) {
      inspecting = on;
      if (!on) showPick(-1);
    },
    zoom,
    dispose() {
      disposed = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      host.removeEventListener("pointerdown", onPointerDown);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerup", endDrag);
      host.removeEventListener("pointercancel", endDrag);
      host.removeEventListener("pointerleave", onPointerLeave);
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
          for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap"]) material[key]?.dispose();
          material.dispose();
        }
      });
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
