import Heading from "../components/Heading";
import Icon from "../components/Icon";
import ModelControls from "../components/ModelControls";
import { showcase } from "../data/showcase";
import styles from "./Showcase.module.scss";

// Everything here works the model, so it waits until there is one; without 3D it steps aside.
export default function Showcase({ controls, status, onExplore, onWalk }) {
  const waiting = status !== "ready", failed = status === "failed";
  return (
    <section className={`section ${styles.showcase}`} id="showcase" data-stop="showcase" aria-labelledby="showcase-title">
      <div className="panel side-left" data-reveal="left">
        <Heading id="showcase-title">Take the building apart.</Heading>
        <p className={styles.caption}>{showcase.caption}</p>
        <p className="lead">{showcase.description}</p>
        {failed ? (
          <p className={styles.still}>This browser cannot show the model in 3D, so here is a still picture of it.</p>
        ) : (
          <>
            <div className={styles.actions}>
              <button type="button" className="btn btn--primary" disabled={waiting} onClick={onWalk}>
                <Icon name="walk" size={18} />
                Walk inside
              </button>
              <button type="button" className="btn" disabled={waiting} onClick={onExplore}>
                <Icon name="expand" size={18} />
                Full screen
              </button>
            </div>
            <p className={styles.hint}>
              <Icon name="rotate" size={16} />
              Drag to turn the model, point at a part to see what it is
            </p>
          </>
        )}
      </div>
      {!failed && (
        <div className="panel side-right" data-reveal="right">
          <fieldset className={styles.panel} disabled={waiting} aria-label="Model controls">
            <ModelControls controls={controls} />
          </fieldset>
        </div>
      )}
    </section>
  );
}
