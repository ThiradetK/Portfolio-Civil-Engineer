import { useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createTween } from "../scene/cameraTween.js";
import { easeInOutCubic } from "../scene/easing.js";
import { ORBIT_VIEWS, blendOrbit, orbitParamsOf, orbitPose } from "../scene/orbitViews.js";
import { liftFor, parkedSpin, spinFor } from "../scene/modelSpin.js";
import styles from "./BuildingViewer.module.scss";

const MODEL_URL = "/models/building.glb";
const POSTER_URL = "/models/poster.webp";
const TWEEN_MS = 1200;
const FADE_MS = 400;
// Strip the walls and glazing; keep slabs, roof and services so the structure still reads as a building.
const CUTAWAY_GROUPS = ["envelope", "facade"];
const DESKTOP_MIN = 1024;
const BASE_FOV = 35;
const FIT_ASPECT = 1.15; // keep the horizontal field at least as wide as at this aspect
const STAGE = 0.55; // desktop: the building is centred and sized to about the middle 55% of the screen width
const FOLLOW_TAU = 0.16; // seconds; scroll-follow damping time constant (higher = silkier, laggier)
const SPIN_TAU = 0.35; // seconds; the building turns with a little more weight than the camera
const ORBIT_TAU = 0.09; // seconds; how quickly a drag catches up with the pointer
const THROW = 0.35; // seconds of release velocity the model keeps turning for (inertia)
const LIFT = 0.035; // how high the building floats while turning, as a fraction of its radius


// Fixed full-screen model behind the page. Draws a frame only while something moves.
export default function BuildingViewer({ ref, onReady, sheet, keyboard = false }) {
  const hostRef = useRef(null);
  const apiRef = useRef(null);
  const onReadyRef = useRef(onReady);
  const [status, setStatus] = useState("loading"); // loading | ready | failed
  const [interactive, setInteractiveState] = useState(false);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useImperativeHandle(ref, () => ({
    goToView: (name, opts) => apiRef.current?.goToView(name, opts),
    setCutaway: (on) => apiRef.current?.setCutaway(on),
    setLayerVisible: (group, on) => apiRef.current?.setLayerVisible(group, on),
    scrubTo: (from, to, t) => apiRef.current?.scrubTo(from, to, t),
    spinTo: (progress, parked) => apiRef.current?.spinTo(progress, parked),
    setInteractive: (on) => {
      setInteractiveState(on);
      apiRef.current?.setInteractive(on);
    },
  }), []);

  useEffect(() => {
    const host = hostRef.current;
    const width = () => Math.max(host.clientWidth, 1);
    const height = () => Math.max(host.clientHeight, 1);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: window.innerWidth >= 700, alpha: true, powerPreference: "high-performance" });
    } catch (error) {
      console.error("3D view unavailable (WebGL):", error);
      setStatus("failed");
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < DESKTOP_MIN ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0); // transparent: the CSS spotlight glow shows behind the building
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.8;
    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x8a8f86, 1.1));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    sun.position.set(-30, 50, 30);
    scene.add(sun);

    const camera = new THREE.PerspectiveCamera(35, width() / height(), 0.3, 600);
    camera.position.set(60, 30, 60);
    camera.lookAt(0, 0, 0);

    let disposed = false;
    let raf = 0;
    let views = {};
    let groups = {};
    let modelCenter = new THREE.Vector3();
    let tween = null;
    let follow = null; // { position, quaternion } the camera eases toward while scrolling
    let lastFrame = 0;
    let modelRadius = 1;
    const fades = new Map(); // group name -> { from, to, start }
    const opacity = {}; // group name -> current 0..1
    const layerOff = {};
    let cutaway = false;
    let pending = { view: null, instant: true };
    let drag = null;
    let interactiveOn = false;
    let shownModel = false;
    // Turntable the building sits on, centred on it, so it turns in place over the static grid.
    const pivot = new THREE.Group();
    let spin = 0;
    let spinTarget = 0;
    let lift = 0;
    const orbitLeft = { yaw: 0, pitch: 0 }; // drag/keys/throw still to apply, eased out over frames

    const applyOpacity = (name, value) => {
      opacity[name] = value;
      const group = groups[name];
      if (!group) return;
      group.visible = value > 0.001;
      group.traverse((obj) => {
        const base = obj.userData.baseMaterial;
        if (!obj.isMesh || !base) return;
        obj.material.opacity = base.opacity * value;
        obj.material.transparent = base.transparent || value < 1;
        obj.material.depthWrite = base.depthWrite && value >= 1;
      });
    };

    const frame = (now) => {
      raf = 0;
      if (disposed) return;
      let keepGoing = false;
      const dt = Math.min((now - (lastFrame || now)) / 1000, 0.1);
      lastFrame = now;
      if (tween) {
        const { pose, done } = tween.sample(now);
        camera.position.copy(pose.position);
        camera.quaternion.copy(pose.quaternion);
        if (done) tween = null;
        else keepGoing = true;
      } else if (follow) {
        // Frame-rate independent exponential ease: wheel steps turn into one continuous glide.
        const k = 1 - Math.exp(-dt / FOLLOW_TAU);
        camera.position.lerp(follow.position, k);
        camera.quaternion.slerp(follow.quaternion, k);
        const settled = camera.position.distanceTo(follow.position) < modelRadius * 1e-4 && camera.quaternion.angleTo(follow.quaternion) < 1e-4;
        if (settled) {
          camera.position.copy(follow.position);
          camera.quaternion.copy(follow.quaternion);
          follow = null;
        } else keepGoing = true;
      }
      if (orbitLeft.yaw || orbitLeft.pitch) {
        const k = 1 - Math.exp(-dt / ORBIT_TAU);
        const yaw = orbitLeft.yaw * k, pitch = orbitLeft.pitch * k;
        orbitLeft.yaw -= yaw;
        orbitLeft.pitch -= pitch;
        if (Math.abs(orbitLeft.yaw) + Math.abs(orbitLeft.pitch) < 1e-4) orbitLeft.yaw = orbitLeft.pitch = 0;
        else keepGoing = true;
        orbit(yaw, pitch);
      }
      if (spin !== spinTarget || lift > 0) {
        const k = 1 - Math.exp(-dt / SPIN_TAU);
        spin += (spinTarget - spin) * k;
        lift += (liftFor(spinTarget - spin) - lift) * k;
        if (Math.abs(spinTarget - spin) < 1e-4 && lift < 1e-3) {
          spin = spinTarget;
          lift = 0;
        } else keepGoing = true;
        pivot.rotation.y = spin;
        pivot.position.y = modelCenter.y + lift * LIFT * modelRadius;
      }
      for (const [name, fade] of fades) {
        const k = FADE_MS <= 0 ? 1 : Math.min((now - fade.start) / FADE_MS, 1);
        applyOpacity(name, fade.from + (fade.to - fade.from) * k);
        if (k >= 1) fades.delete(name);
        else keepGoing = true;
      }
      renderer.render(scene, camera);
      if (import.meta.env.DEV) window.__viewerFrames = (window.__viewerFrames ?? 0) + 1;
      if (!shownModel && Object.keys(groups).length) {
        shownModel = true;
        setStatus("ready");
      }
      // Continue straight to the next frame: invalidate() would reset dt to 0 and stall every ease.
      if (keepGoing && !raf && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const invalidate = () => {
      if (disposed || document.hidden) return;
      if (!raf) {
        lastFrame = 0; // first frame after idle gets dt = 0, no jump
        raf = requestAnimationFrame(frame);
      }
    };

    const setSize = () => {
      const w = width(), h = height();
      const desktop = w >= DESKTOP_MIN;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Fit the building to its stage (centre 55% on desktop, full width on mobile); a narrow stage
      // widens the vertical FOV so the building still fits side to side.
      const stageAspect = (desktop ? w * STAGE : w) / h;
      const halfTan = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * Math.max(1, FIT_ASPECT / stageAspect);
      camera.fov = Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(halfTan)), 58);
      camera.updateProjectionMatrix();
      invalidate();
    };

    const poseOf = (name) => {
      const v = views[name];
      return v && { position: new THREE.Vector3().fromArray(v.position), quaternion: new THREE.Quaternion().fromArray(v.quaternion) };
    };
    const currentPose = () => ({ position: camera.position.clone(), quaternion: camera.quaternion.clone() });

    const fadeGroup = (name, visible) => {
      const to = visible ? 1 : 0;
      const from = opacity[name] ?? 1;
      if (from === to && !fades.has(name)) return;
      fades.set(name, { from, to, start: performance.now() });
      invalidate();
    };
    const groupTarget = (name) => !(layerOff[name] || (cutaway && CUTAWAY_GROUPS.includes(name)));

    // Tween around the building (not a straight line through it), aiming at its centre the whole way.
    const orbitTween = (toParams, duration, start) => {
      const fromParams = orbitParamsOf(camera.position, modelCenter, modelRadius);
      const fromQuaternion = camera.quaternion.clone();
      return {
        sample(now) {
          const t = Math.min(Math.max((now - start) / duration, 0), 1);
          const k = easeInOutCubic(t);
          const pose = orbitPose(modelCenter, modelRadius, blendOrbit(fromParams, toParams, k));
          return {
            pose: {
              position: new THREE.Vector3().fromArray(pose.position),
              // Ease from wherever the camera was looking into looking at the centre.
              quaternion: fromQuaternion.clone().slerp(new THREE.Quaternion().fromArray(pose.quaternion), k),
            },
            done: t >= 1,
          };
        },
      };
    };

    const api = {
      goToView(name, { instant = false, duration = TWEEN_MS } = {}) {
        if (!Object.keys(views).length) {
          pending = { view: name, instant: true };
          return;
        }
        const target = poseOf(name);
        if (!target) {
          if (import.meta.env.DEV) console.warn(`Unknown view "${name}"`);
          return;
        }
        follow = null;
        const jump = instant;
        tween = ORBIT_VIEWS[name] && !jump
          ? orbitTween(ORBIT_VIEWS[name], duration, performance.now())
          : createTween(currentPose(), target, jump ? 0 : duration, performance.now());
        invalidate();
      },
      // Scroll-linked camera: blend two views by t and glide there (cancels any running tween).
      scrubTo(fromName, toName, t) {
        tween = null;
        orbitLeft.yaw = orbitLeft.pitch = 0;
        const pa = ORBIT_VIEWS[fromName], pb = ORBIT_VIEWS[toName];
        if (pa && pb) {
          const pose = orbitPose(modelCenter, modelRadius, blendOrbit(pa, pb, t));
          follow = { position: new THREE.Vector3().fromArray(pose.position), quaternion: new THREE.Quaternion().fromArray(pose.quaternion) };
        } else {
          const a = poseOf(fromName), b = poseOf(toName);
          if (!a || !b) return;
          follow = { position: a.position.lerp(b.position, t), quaternion: a.quaternion.slerp(b.quaternion, t) };
        }
        invalidate();
      },
      // Scroll progress 0..1 turns the building once over the page; parked = back to a whole turn.
      spinTo(progress, parked) {
        spinTarget = parked ? parkedSpin(spin) : spinFor(progress);
        if (spinTarget !== spin) invalidate();
      },
      setCutaway(on) {
        cutaway = on;
        CUTAWAY_GROUPS.forEach((name) => fadeGroup(name, groupTarget(name)));
      },
      setLayerVisible(name, on) {
        layerOff[name] = !on;
        fadeGroup(name, groupTarget(name));
      },
      setInteractive(on) {
        interactiveOn = on;
        if (!on) drag = null;
      },
    };
    apiRef.current = api;

    // Orbit around the point the current view looks at (only while the Showcase is active).
    const orbitTarget = () => {
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const distance = Math.max(8, modelCenter.clone().sub(camera.position).dot(forward));
      return camera.position.clone().add(forward.multiplyScalar(distance));
    };
    const orbit = (dYaw, dPitch) => {
      tween = null;
      follow = null;
      const target = orbitTarget();
      const offset = camera.position.clone().sub(target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dYaw);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const tilted = offset.clone().applyAxisAngle(right, dPitch);
      const elevation = Math.asin(tilted.y / tilted.length());
      if (elevation > 0.05 && elevation < 1.35) offset.copy(tilted);
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
    };
    // Queue a turn; the frame loop eases it in, so drags and throws glide instead of snapping.
    const nudge = (dYaw, dPitch) => {
      tween = null;
      follow = null;
      orbitLeft.yaw += dYaw;
      orbitLeft.pitch += dPitch;
      invalidate();
    };
    const onPointerDown = (event) => {
      if (!interactiveOn || (event.pointerType === "mouse" && event.button !== 0)) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, type: event.pointerType, moves: [] };
      if (event.pointerType === "mouse") host.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      const dYaw = -dx * 0.005, dPitch = drag.type === "mouse" ? -dy * 0.004 : 0;
      const now = performance.now();
      drag.moves = drag.moves.filter((m) => now - m.t < 100).concat({ t: now, dYaw, dPitch });
      nudge(dYaw, dPitch);
    };
    const endDrag = (event) => {
      if (drag?.id !== event.pointerId) return;
      // Throw: keep turning with the last 100 ms of pointer speed, then glide to a stop.
      const now = performance.now();
      const recent = drag.moves.filter((m) => now - m.t < 100);
      if (recent.length > 1) {
        const span = Math.max(now - recent[0].t, 16) / 1000;
        const sum = recent.reduce((acc, m) => [acc[0] + m.dYaw, acc[1] + m.dPitch], [0, 0]);
        nudge((sum[0] / span) * THROW, (sum[1] / span) * THROW);
      }
      drag = null;
    };
    const onKeyDown = (event) => {
      if (!interactiveOn) return;
      const step = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[event.key];
      if (!step) return;
      event.preventDefault();
      nudge(step[0], step[1]);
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
      setStatus("failed");
    };

    host.addEventListener("pointerdown", onPointerDown);
    host.addEventListener("pointermove", onPointerMove);
    host.addEventListener("pointerup", endDrag);
    host.addEventListener("pointercancel", endDrag);
    host.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibility);
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    const resizeObserver = new ResizeObserver(setSize);
    resizeObserver.observe(host);
    setSize();

    const load = () => {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      loader.load(
        MODEL_URL,
        (gltf) => {
          if (disposed) return;
          const model = gltf.scene;
          views = { ...model.userData.views };
          // Each group gets its own material copies so fading one group never fades another.
          for (const group of model.children) {
            groups[group.name] = group;
            const copies = new Map();
            group.traverse((obj) => {
              if (!obj.isMesh) return;
              if (!copies.has(obj.material)) copies.set(obj.material, obj.material.clone());
              obj.material = copies.get(obj.material);
              obj.userData.baseMaterial = { opacity: obj.material.opacity, transparent: obj.material.transparent, depthWrite: obj.material.depthWrite };
            });
            opacity[group.name] = 1;
          }
          const bounds = new THREE.Box3().setFromObject(model);
          // Aim at the building itself: the site/landscape spreads wider and would pull the framing off-centre.
          const building = new THREE.Box3();
          model.children.forEach((group) => group.name !== "site" && building.expandByObject(group));
          (building.isEmpty() ? bounds : building).getCenter(modelCenter);
          const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
          modelRadius = radius;
          // Blueprint ground grid under the building.
          const grid = new THREE.GridHelper(radius * 8, 64, 0x4a4338, 0x24262b);
          grid.position.set(modelCenter.x, bounds.min.y - 0.02, modelCenter.z);
          scene.add(grid);
          // Computed aerial stops sit alongside the SketchUp scenes from the glb.
          for (const [name, params] of Object.entries(ORBIT_VIEWS)) views[name] = orbitPose(modelCenter, radius, params);
          pivot.position.copy(modelCenter);
          model.position.sub(modelCenter);
          pivot.add(model);
          scene.add(pivot);
          Object.entries(layerOff).forEach(([name, off]) => off && applyOpacity(name, 0));
          if (cutaway) CUTAWAY_GROUPS.forEach((name) => applyOpacity(name, 0));
          const first = pending.view && views[pending.view] ? pending.view : "Hero";
          if (views[first]) {
            const pose = poseOf(first);
            camera.position.copy(pose.position);
            camera.quaternion.copy(pose.quaternion);
          }
          invalidate();
          onReadyRef.current?.(Object.keys(views));
        },
        undefined,
        (error) => {
          if (disposed) return;
          console.error("3D model failed to load:", error);
          setStatus("failed");
        },
      );
    };
    const idle = window.requestIdleCallback ? window.requestIdleCallback(load, { timeout: 1500 }) : window.setTimeout(load, 200);

    return () => {
      disposed = true;
      apiRef.current = null;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      host.removeEventListener("pointerdown", onPointerDown);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerup", endDrag);
      host.removeEventListener("pointercancel", endDrag);
      host.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      // Meshes and the grid (LineSegments) alike: anything holding GPU geometry or materials.
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        for (const material of [obj.material].flat()) {
          if (!material) continue;
          for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap"]) material[key]?.dispose();
          material.dispose();
        }
      });
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className={styles.viewer} data-status={status} data-interactive={interactive || undefined} aria-hidden={!keyboard}>
      <img className={styles.poster} src={POSTER_URL} alt="" onError={(event) => event.currentTarget.remove()} />
      <div
        ref={hostRef}
        className={styles.canvas}
        // No tabIndex at all outside the Showcase: -1 would still take focus on click and grab arrow keys.
        tabIndex={keyboard ? 0 : undefined}
        role={keyboard ? "application" : undefined}
        aria-label={keyboard ? "3D building model. Drag or use arrow keys to orbit." : undefined}
      />
      <div className={styles.hud} aria-hidden="true">
        {["tl", "tr", "bl", "br"].map((pos) => <span key={pos} className={styles.corner} data-pos={pos} />)}
        <span className={styles.tag}>{status === "loading" ? "Loading model…" : status === "failed" ? "Preview image" : "Live model · SketchUp → glTF"}</span>
        {sheet && (
          <div className={styles.titleBlock}>
            <span>Sheet {sheet.number}</span>
            <strong key={sheet.number}>{sheet.title}</strong>
          </div>
        )}
        {interactive && <span className={styles.hint}>Drag to orbit · scroll to return</span>}
      </div>
    </div>
  );
}
