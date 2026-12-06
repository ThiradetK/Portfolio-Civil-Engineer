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
  const [showcaseActive, setShowcaseActive] = useState(false);
  if (import.meta.env.DEV) window.__viewer = viewerRef;

  const showSection = useCallback((id, instant) => {
    setShowcaseActive(id === "showcase");
    const viewer = viewerRef.current;
    if (!viewer || !id) return;
    const { view, cutaway } = viewForSection(id);
    viewer.goToView(view, { instant });
    viewer.setCutaway(cutaway);
    viewer.setInteractive(id === "showcase");
  }, []);

  // Deep links and reloads mid-page start at that section's view with no tween.
  const handleReady = useCallback(() => {
    activeRef.current = readActiveSection();
    showSection(activeRef.current, true);
  }, [showSection]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const id = readActiveSection();
      if (id === activeRef.current) return;
      activeRef.current = id;
      showSection(id, false);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [showSection]);

  return (
    <>
      <Suspense fallback={<img className="viewer-fallback" src="/models/poster.webp" alt="" />}>
        <BuildingViewer ref={viewerRef} onReady={handleReady} />
      </Suspense>
      <SiteHeader />
      <main className="site-main">
        <Hero />
        <Experience />
        <Projects />
        <Expertise />
        <Showcase viewer={viewerRef} active={showcaseActive} />
        <Lessons />
        <Contact />
      </main>
    </>
  );
}
