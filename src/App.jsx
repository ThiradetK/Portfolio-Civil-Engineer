import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { pickActiveSection } from "./scene/activeSection";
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

const readActiveSection = () => {
  const rects = [...document.querySelectorAll(".site-main > section[id]")].map((el) => {
    const { top, bottom } = el.getBoundingClientRect();
    return { id: el.id, top, bottom };
  });
  return pickActiveSection(rects, window.innerHeight);
};

export default function App() {
  const viewerRef = useRef(null);
  const activeRef = useRef(null);
  const [activeId, setActiveId] = useState(null);
  if (import.meta.env.DEV) window.__viewer = viewerRef;

  const showSection = useCallback((id, { instant = false, duration } = {}) => {
    setActiveId(id);
    const viewer = viewerRef.current;
    if (!viewer || !id) return;
    const { view, cutaway } = viewForSection(id);
    viewer.goToView(view, { instant, duration });
    viewer.setCutaway(cutaway);
    viewer.setInteractive(id === "showcase");
  }, []);

  // On load the camera swoops in from high above to the current section's view (deep links included).
  const handleReady = useCallback(() => {
    activeRef.current = readActiveSection();
    if (reducedMotion()) return showSection(activeRef.current, { instant: true });
    viewerRef.current?.goToView("Intro", { instant: true });
    showSection(activeRef.current, { duration: FLY_IN_MS });
  }, [showSection]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      document.documentElement.dataset.scrolled = window.scrollY > 8;
      const id = readActiveSection();
      if (id === activeRef.current) return;
      activeRef.current = id;
      showSection(id);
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
      <Suspense fallback={<img className="viewer-fallback" src="/models/poster.webp" alt="" />}>
        <BuildingViewer ref={viewerRef} onReady={handleReady} />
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
