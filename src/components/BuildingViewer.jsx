import { useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createTween } from "../scene/cameraTween.js";
import { ORBIT_VIEWS, orbitPose } from "../scene/orbitViews.js";
import styles from "./BuildingViewer.module.scss";

const MODEL_URL = "/models/building.glb";
const POSTER_URL = "/models/poster.webp";
const TWEEN_MS = 1200;
const FADE_MS = 400;
// services/other hold the roof sheets (SketchUp tags M&E / Layer0).
const CUTAWAY_GROUPS = ["envelope", "facade", "roof", "services", "other", "site"];
const DESKTOP_MIN = 1024;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Fixed full-screen model behind the page. Draws a frame only while something moves.
export default function BuildingViewer({ ref, onReady }) {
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
      renderer = new THREE.WebGLRenderer({ antialias: window.innerWidth >= 700, powerPreference: "high-performance" });
    } catch (error) {
      console.error("3D view unavailable (WebGL):", error);
      setStatus("failed");
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < DESKTOP_MIN ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xebf0f5);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x8a8f86, 1.1));
    const sun = new THREE.DirectionalLight(0xfff3dc, 2.2);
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
    const fades = new Map(); // group name -> { from, to, start }
    const opacity = {}; // group name -> current 0..1
    const layerOff = {};
    let cutaway = false;
    let pending = { view: null, instant: true };
    let drag = null;
    let interactiveOn = false;
    let shownModel = false;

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
      if (tween) {
        const { pose, done } = tween.sample(now);
        camera.position.copy(pose.position);
        camera.quaternion.copy(pose.quaternion);
        if (done) tween = null;
        else keepGoing = true;
      }
      for (const [name, fade] of fades) {
        const k = FADE_MS <= 0 || reducedMotion() ? 1 : Math.min((now - fade.start) / FADE_MS, 1);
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
      if (keepGoing) invalidate();
    };
    const invalidate = () => {
      if (!raf && !disposed && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const applyViewOffset = () => {
      const w = width(), h = height();
      if (w >= DESKTOP_MIN) camera.setViewOffset(w, h, -w * 0.18, 0, w, h);
      else camera.clearViewOffset();
    };
    const setSize = () => {
      renderer.setSize(width(), height(), false);
      camera.aspect = width() / height();
      applyViewOffset();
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
        const jump = instant || reducedMotion();
        tween = createTween(currentPose(), target, jump ? 0 : duration, performance.now());
        invalidate();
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
      const target = orbitTarget();
      const offset = camera.position.clone().sub(target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dYaw);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const tilted = offset.clone().applyAxisAngle(right, dPitch);
      const elevation = Math.asin(tilted.y / tilted.length());
      if (elevation > 0.05 && elevation < 1.35) offset.copy(tilted);
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
      invalidate();
    };
    const onPointerDown = (event) => {
      if (!interactiveOn || (event.pointerType === "mouse" && event.button !== 0)) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, type: event.pointerType };
      if (event.pointerType === "mouse") host.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      orbit(-dx * 0.005, drag.type === "mouse" ? -dy * 0.004 : 0);
    };
    const endDrag = (event) => {
      if (drag?.id === event.pointerId) drag = null;
    };
    const onKeyDown = (event) => {
      if (!interactiveOn) return;
      const step = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[event.key];
      if (!step) return;
      event.preventDefault();
      orbit(step[0], step[1]);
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
          bounds.getCenter(modelCenter);
          const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
          // Computed aerial stops sit alongside the SketchUp scenes from the glb.
          for (const [name, params] of Object.entries(ORBIT_VIEWS)) views[name] = orbitPose(modelCenter, radius, params);
          scene.add(model);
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
      scene.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.geometry.dispose();
        for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap"]) obj.material[key]?.dispose();
        obj.material.dispose();
      });
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className={styles.viewer} data-status={status} data-interactive={interactive || undefined} aria-hidden={!interactive}>
      <img className={styles.poster} src={POSTER_URL} alt="" onError={(event) => event.currentTarget.remove()} />
      <div
        ref={hostRef}
        className={styles.canvas}
        tabIndex={interactive ? 0 : -1}
        role={interactive ? "application" : undefined}
        aria-label={interactive ? "3D building model. Drag or use arrow keys to orbit." : undefined}
      />
    </div>
  );
}
