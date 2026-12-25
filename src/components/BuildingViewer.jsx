import { useEffect, useRef, useState } from "react";
import { createStage } from "../scene/createStage.js";
import { clock } from "../scene/sun.js";
import { showcase } from "../data/showcase";
import styles from "./BuildingViewer.module.scss";

const POSTER_URL = "/models/poster.webp";
const SUN_ARC = { from: 5, to: 19 }; // hours the little sun travels its arc

// Fixed full-screen model behind the page, plus everything drawn over it (labels, sheet title, clock).
// stageRef receives the stage's controls (createStage.js); it stays null without WebGL.
// status: loading | ready | failed, as last reported through onStatus.
export default function BuildingViewer({ stageRef, status, onStatus, onReady, sheet, keyboard = false, labelled = false }) {
  const hostRef = useRef(null);
  const skyRef = useRef(null);
  const clockRef = useRef(null);
  const progressRef = useRef(null);
  const tipRef = useRef(null);
  const labelRefs = useRef([]);
  const onReadyRef = useRef(onReady);
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    try {
      stageRef.current = createStage(hostRef.current, {
        onStatus,
        onReady: () => {
          stageRef.current.setLabels(showcase.labels.map((label, i) => ({ el: labelRefs.current[i], match: label.match })));
          onReadyRef.current?.();
        },
        onProgress: (done) => progressRef.current?.style.setProperty("--done", done),
        onLight: (hour, { day, lamps }) => {
          skyRef.current?.style.setProperty("--day", day.toFixed(3));
          skyRef.current?.style.setProperty("--dusk", (Math.min(day, lamps) * 2).toFixed(3));
          const face = clockRef.current;
          face.lastElementChild.textContent = clock(hour);
          face.style.setProperty("--sun", Math.min(Math.max((hour - SUN_ARC.from) / (SUN_ARC.to - SUN_ARC.from), 0), 1).toFixed(3));
        },
        onPick: (element) => {
          setPicked((before) => (before?.id === element?.id ? before : element));
          if (element && tipRef.current) tipRef.current.style.transform = `translate3d(${element.x}px, ${element.y}px, 0)`;
        },
      });
    } catch (error) {
      console.error("3D view unavailable (WebGL):", error);
      onStatus("failed");
    }
    return () => {
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, [stageRef, onStatus]);

  return (
    <>
      <div className={styles.sky} ref={skyRef} aria-hidden="true">
        <span data-sky="dusk" />
        <span data-sky="day" />
      </div>
      <div className={styles.viewer} data-status={status} aria-hidden={!keyboard}>
        <img className={styles.poster} src={status === "failed" ? POSTER_URL : undefined} alt="" />
        <div
          ref={hostRef}
          className={styles.canvas}
          // No tabIndex at all outside the Showcase: -1 would still take focus on click and grab arrow keys.
          tabIndex={keyboard ? 0 : undefined}
          role={keyboard ? "application" : undefined}
          aria-label={keyboard ? "3D building model. Drag or use arrow keys to orbit." : undefined}
        />
        <div className={styles.labels} data-on={(labelled && status === "ready") || undefined} aria-hidden="true">
          {showcase.labels.map((label, i) => (
            <div key={label.title} ref={(el) => { labelRefs.current[i] = el; }} className={styles.label} style={{ "--i": i }}>
              <p><strong>{label.title}</strong>{label.spec}</p>
            </div>
          ))}
        </div>
        <div ref={tipRef} className={styles.tip} data-on={Boolean(picked) || undefined} aria-hidden="true">
          {picked && (
            <p>
              <strong>{picked.kind}</strong>
              <span>{picked.name}</span>
              {picked.spec && <span>{picked.spec}</span>}
              {picked.steel > 0 && <span>{picked.volume.toFixed(2)} m³ concrete, {Math.round(picked.steel)} kg steel</span>}
            </p>
          )}
        </div>
        <div className={styles.hud} aria-hidden="true">
          {status === "loading" && (
            <p className={styles.loading} ref={progressRef}>Loading model</p>
          )}
          {/* Always mounted: the stage writes the hour straight into it. */}
          <div className={styles.titleBlock} data-on={status === "ready" || undefined}>
            {sheet && <p key={sheet.number}><span>{sheet.number}</span>{sheet.title}</p>}
            <p className={styles.clock} ref={clockRef}>
              <svg viewBox="0 0 44 20" width="44" height="20" fill="none">
                <path d="M2 18a20 16 0 0 1 40 0" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5 2.5" />
              </svg>
              <i />
              <time />
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
