import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { SHEETS } from "./data/sheets";
import { pickActiveSection } from "./scene/activeSection";
import { scrollBlend } from "./scene/scrollBlend";
import { easeInOutCubic } from "./scene/easing";
import { viewForSection } from "./scene/sectionViews";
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
const BuildingViewer = lazy(() => import("./components/BuildingViewer"));

const FLY_IN_MS = 2600;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const readRects = () => [...document.querySelectorAll(".site-main > section[id]")].map((el) => {
  const { top, bottom } = el.getBoundingClientRect();
  return { id: el.id, top, bottom };
});
const readActiveSection = () => pickActiveSection(readRects(), window.innerHeight);

// The camera pose for the current scroll position: a blend of the two nearest sections' views.
const scrubCamera = (viewer) => {
  const blend = scrollBlend(readRects(), window.innerHeight);
  if (!viewer || !blend) return null;
  viewer.scrubTo(viewForSection(blend.from).view, viewForSection(blend.to).view, blend.t);
  return blend;
};

export default function App() {
  const viewerRef = useRef(null);
  const activeRef = useRef(null);
  const [activeId, setActiveId] = useState(null);
  if (import.meta.env.DEV) window.__viewer = viewerRef;

  // Section changes switch cutaway and interaction; the camera itself follows the scroll (scrubCamera).
  // Inside the Showcase the camera is the visitor's, so it parks on that section's view instead.
  const showSection = useCallback((id) => {
    setActiveId(id);
    const viewer = viewerRef.current;
    if (!viewer || !id) return;
    const { view, cutaway } = viewForSection(id);
    viewer.setCutaway(cutaway);
    viewer.setInteractive(true); // drag to orbit anywhere; the next scroll glides the camera back
    if (id === "showcase") viewer.goToView(view);
  }, []);

  // On load the camera swoops in from high above to the current scroll position's view (deep links included).
  const handleReady = useCallback(() => {
    const viewer = viewerRef.current;
    activeRef.current = readActiveSection();
    showSection(activeRef.current);
    if (activeRef.current === "showcase") return;
    const blend = scrubCamera(viewer);
    if (reducedMotion() || !blend) return;
    viewer.goToView("Intro", { instant: true });
    viewer.goToView(viewForSection(blend.t < 0.5 ? blend.from : blend.to).view, { duration: FLY_IN_MS });
  }, [showSection]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      document.documentElement.dataset.scrolled = window.scrollY > 8;
      const id = readActiveSection();
      if (id !== activeRef.current) {
        activeRef.current = id;
        showSection(id);
      }
      if (id !== "showcase") scrubCamera(viewerRef.current);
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
  }, [showSection]);

  // In-page links (nav, back to top) glide over 1–2 s instead of the browser's short smooth scroll.
  useEffect(() => {
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const onClick = (event) => {
      const link = event.target.closest?.('a[href^="#"]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      history.pushState(null, "", link.hash);
      const scrollMargin = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const from = window.scrollY;
      const to = Math.min(target.getBoundingClientRect().top + from - scrollMargin, document.documentElement.scrollHeight - window.innerHeight);
      // Short hops take 1 s, a trip across several screens takes up to 2 s.
      const duration = reducedMotion() ? 0 : 1000 + Math.min(Math.abs(to - from) / (window.innerHeight * 4), 1) * 1000;
      const start = performance.now();
      stop();
      const step = (now) => {
        const t = duration ? Math.min((now - start) / duration, 1) : 1;
        window.scrollTo({ top: from + (to - from) * easeInOutCubic(t), behavior: "instant" });
        if (t < 1) frame = requestAnimationFrame(step);
        else {
          frame = 0;
          target.setAttribute("tabindex", "-1");
          target.focus({ preventScroll: true });
        }
      };
      frame = requestAnimationFrame(step);
    };
    // The visitor grabbing the wheel or touching the screen takes over from the animation.
    const interrupt = () => frame && stop();
    document.addEventListener("click", onClick);
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("touchstart", interrupt, { passive: true });
    return () => {
      stop();
      document.removeEventListener("click", onClick);
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("touchstart", interrupt);
    };
  }, []);

  // Cards rise in as they enter the viewport (fade only under reduced motion, see _motion.scss).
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
    const targets = document.querySelectorAll(".site-main > section:not(#top) > *");
    targets.forEach((el) => {
      // Already on screen (deep link, reload mid-page): show without waiting.
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("is-in");
      el.classList.add("reveal");
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <Suspense fallback={<div className="viewer-fallback" />}>
        <BuildingViewer ref={viewerRef} onReady={handleReady} sheet={SHEETS[activeId ?? "top"]} />
      </Suspense>
      <div className="scroll-progress" aria-hidden="true" />
      <SiteHeader active={activeId} />
      <main className="site-main">
        <Hero />
        <Experience />
        <Projects />
        <Expertise />
        <Showcase viewer={viewerRef} active={activeId === "showcase"} />
        <Lessons />
        <Contact />
      </main>
    </>
  );
}
