import { lazy, Suspense, useRef } from "react";
import Contact from "./sections/Contact";
import Experience from "./sections/Experience";
import Expertise from "./sections/Expertise";
import Hero from "./sections/Hero";
import Lessons from "./sections/Lessons";
import Projects from "./sections/Projects";
import SiteHeader from "./sections/SiteHeader";
import "./styles/global.scss";

// three.js stays out of the first bundle so the text paints before the model code downloads.
const BuildingViewer = lazy(() => import("./components/BuildingViewer"));

export default function App() {
  const viewerRef = useRef(null);
  if (import.meta.env.DEV) window.__viewer = viewerRef;

  return (
    <>
      <Suspense fallback={<img className="viewer-fallback" src="/models/poster.webp" alt="" />}>
        <BuildingViewer ref={viewerRef} />
      </Suspense>
      <SiteHeader />
      <main className="site-main">
        <Hero />
        <Experience />
        <Projects />
        <Expertise />
        <Lessons />
        <Contact />
      </main>
    </>
  );
}
