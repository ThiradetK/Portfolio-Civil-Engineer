import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import "./building/load"; // first: the model is built while the page renders
import ModelControls from "./components/ModelControls";
import TourBar from "./components/TourBar";
import Icon from "./components/Icon";
import { useModelControls } from "./components/useModelControls";
import { SHEETS } from "./data/sheets";
import { pickActiveSection } from "./scene/activeSection";
import { easeInOutCubic } from "./scene/easing";
import { scrollBlend } from "./scene/scrollBlend";
import { STOPS, blendStops, stopFor } from "./scene/stops";
import Contact from "./sections/Contact";
import Experience from "./sections/Experience";
import Expertise from "./sections/Expertise";
import Hero from "./sections/Hero";
import Lessons from "./sections/Lessons";
import Projects from "./sections/Projects";
import Showcase from "./sections/Showcase";
import SiteHeader from "./sections/SiteHeader";
import "./styles/global.scss";

// three.js stays out of the first bundle so the text paints before the model code downloads.
// Should that download fail, the page goes on without the model.
const viewer = import("./components/BuildingViewer").catch(() => ({ default: NoViewer }));
const BuildingViewer = lazy(() => viewer);

function NoViewer({ onStatus }) {
  useEffect(() => onStatus("failed"), [onStatus]);
  return null;
}

const ENTER_MS = 1400; // the camera settling into the BIM section
const TOUR_EXIT_MS = 2000; // from inside the building back out to it

const rectsOf = (selector, idOf) => [...document.querySelectorAll(selector)].map((el) => {
  const { top, bottom } = el.getBoundingClientRect();
  return { id: idOf(el), top, bottom };
});
const pageBottom = () => document.documentElement.scrollHeight - window.scrollY; // viewport-relative
const readActiveSection = () =>
  pickActiveSection(rectsOf(".site-main > section[id]", (el) => el.id), window.innerHeight, pageBottom());
// What the stage shows at this scroll position: a blend of the two nearest stops.
const readBlend = () => scrollBlend(rectsOf("[data-stop]", (el) => el.dataset.stop), window.innerHeight, pageBottom());
const stopOf = (blend) => blend && blendStops(stopFor(blend.from), stopFor(blend.to), blend.t);

export default function App() {
  const stage = useRef(null);
  const lenisRef = useRef(null);
  const activeRef = useRef(null);
  const closeButton = useRef(null);
  const [activeId, setActiveId] = useState(null);
  const [stopId, setStopId] = useState("top"); // the nearest scroll stop
  const [mode, setMode] = useState(null); // the model has the whole screen: "explore" or "tour"
  const [status, setStatus] = useState("loading"); // of the model: loading | ready | failed
  const exploring = mode !== null;
  const controls = useModelControls(stage);
  const { reset } = controls;
  if (import.meta.env.DEV) window.__stage = stage;

  const handleStatus = useCallback((next) => {
    setStatus(next);
    if (next === "failed") setMode(null); // nothing left to look at full screen
  }, []);

  // Scrolling drives the whole stage. In the BIM section it only arrives: from there on the camera,
  // the sun and the storeys are the visitor's.
  const enterShowcase = useCallback((duration) => {
    stage.current?.followStop(STOPS.showcase, { camera: false });
    stage.current?.flyTo(STOPS.showcase, duration);
    stage.current?.setInspecting(true);
  }, []);

  // The building draws itself while the camera swoops to the current scroll position (deep links included).
  const handleReady = useCallback(() => {
    stage.current.setInteractive(true); // drag to orbit anywhere; the next scroll glides the camera back
    if (readActiveSection() === "showcase") return enterShowcase();
    const stop = stopOf(readBlend());
    stage.current.followStop(stop, { camera: false });
    stage.current.flyTo(stop);
  }, [enterShowcase]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      // Turning a phone moves the page underneath, but a full-screen model stays the visitor's.
      if ("exploring" in document.documentElement.dataset) return;
      document.documentElement.dataset.scrolled = window.scrollY > 8;
      const id = readActiveSection();
      const before = activeRef.current;
      if (id !== before) {
        activeRef.current = id;
        setActiveId(id);
        if (id === "showcase") enterShowcase(ENTER_MS);
        if (before === "showcase") {
          stage.current?.setInspecting(false);
          reset();
        }
      }
      const blend = readBlend();
      setStopId(blend.t > 0.5 ? blend.to : blend.from);
      if (id !== "showcase") stage.current?.followStop(stopOf(blend));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [enterShowcase, reset]);

  // Smooth page scrolling: wheel steps become one glide, and the stage (which follows scroll) rides
  // along. In-page links (nav, back to top) glide over 1–2 s by distance.
  useEffect(() => {
    // Motion is always on: Lenis would otherwise jump instantly whenever the OS asks for less motion.
    const lenis = new Lenis({ autoRaf: true, lerp: 0.085, wheelMultiplier: 0.9, respectReducedMotion: false });
    lenisRef.current = lenis;

    const onClick = (event) => {
      const link = event.target.closest?.('a[href^="#"]');
      if (!link || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // new tab/window, download
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      history.pushState(null, "", link.hash);
      const offset = -(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
      const focusTarget = () => {
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      };
      const distance = Math.abs(target.getBoundingClientRect().top + offset);
      const duration = 1 + Math.min(distance / (window.innerHeight * 4), 1); // seconds
      // Lenis already subtracts scroll-padding-top, so no offset here.
      lenis.scrollTo(target, { duration, easing: easeInOutCubic, onComplete: focusTarget });
    };
    document.addEventListener("click", onClick);
    return () => {
      lenis.destroy();
      document.removeEventListener("click", onClick);
    };
  }, []);

  // Blocks marked data-reveal arrive as they enter the viewport (styles in _motion.scss).
  // Content stays visible if JS or IntersectionObserver is missing.
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      }),
      { rootMargin: "0px 0px -12% 0px" },
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => {
      // Already on screen (deep link, reload mid-page): show without waiting.
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("is-in");
      el.classList.add("reveal");
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // Full-screen model: the page steps aside and scrolling stops. Exploring, wheel and pinch zoom; on the
  // tour the wheel walks.
  useEffect(() => {
    if (!mode) return undefined;
    const opener = document.activeElement;
    const view = stage.current;
    lenisRef.current?.stop();
    document.documentElement.dataset.exploring = "";
    if (mode === "tour") {
      reset();
      view?.setInspecting(false);
      view?.followStop({ ...STOPS.showcase, explode: 0 }, { camera: false });
      view?.setTour(true);
    } else {
      // On a tall screen the button is in reach before the section takes over the stage.
      if (activeRef.current !== "showcase") enterShowcase(ENTER_MS);
      view?.setZoomable(true);
    }
    closeButton.current?.focus({ preventScroll: true });
    const bar = closeButton.current.parentElement;
    const fit = new ResizeObserver(() => view?.setCovered(bar.offsetHeight));
    fit.observe(bar);
    const onKey = (event) => event.key === "Escape" && setMode(null);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      fit.disconnect();
      view?.setCovered(0);
      delete document.documentElement.dataset.exploring;
      if (mode === "tour") {
        view?.setTour(false);
        enterShowcase(TOUR_EXIT_MS);
      } else view?.setZoomable(false);
      lenisRef.current?.start();
      // The page was laid out anew meanwhile (a phone turned): back to where the model was opened.
      if (readActiveSection() !== "showcase") {
        lenisRef.current?.resize();
        lenisRef.current?.scrollTo("#showcase", { immediate: true });
      }
      // The page is visible again from the next frame on.
      requestAnimationFrame(() => opener?.focus({ preventScroll: true }));
    };
  }, [mode, reset, enterShowcase]);

  const inShowcase = activeId === "showcase";
  return (
    <>
      <div className="scroll-progress" aria-hidden="true" />
      <SiteHeader active={activeId} inert={exploring} />
      <main className="site-main" inert={exploring}>
        <Hero />
        <Experience />
        <Projects />
        <Expertise />
        <Showcase controls={controls} status={status} onExplore={() => setMode("explore")} onWalk={() => setMode("tour")} />
        <Lessons />
        <Contact />
      </main>
      {/* After the content in the DOM (z-index keeps it behind): never the first Tab stop. Keyboard
          orbiting is only offered in the Showcase; elsewhere the canvas takes pointer drags only. */}
      <Suspense fallback={null}>
        <BuildingViewer
          stageRef={stage}
          status={status}
          onStatus={handleStatus}
          onReady={handleReady}
          sheet={mode === "tour" ? null : SHEETS[stopId] ?? SHEETS[activeId] ?? SHEETS.top}
          keyboard={inShowcase}
          labelled={inShowcase && mode !== "tour"}
        />
      </Suspense>
      {exploring && (
        <div className="explore-bar" role="region" aria-label={mode === "tour" ? "Walk through the building" : "Model controls"}>
          {mode === "tour" ? <TourBar stage={stage} /> : <ModelControls controls={controls} compact />}
          <button ref={closeButton} type="button" className="btn btn--primary" onClick={() => setMode(null)}>
            <Icon name="close" size={18} />
            Back to the page
          </button>
        </div>
      )}
    </>
  );
}
