import Heading from "../components/Heading";
import Icon from "../components/Icon";
import ModelControls from "../components/ModelControls";
import { showcase } from "../data/showcase";
import styles from "./Showcase.module.scss";

export default function Showcase({ controls, onExplore, onWalk }) {
  return (
    <section className={`section ${styles.showcase}`} id="showcase" data-stop="showcase" aria-labelledby="showcase-title">
      <div className="panel side-left" data-reveal="left">
        <Heading id="showcase-title">Take the building apart.</Heading>
        <p className={styles.caption}>{showcase.caption}</p>
        <p className="lead">{showcase.description}</p>
        <div className={styles.actions}>
          <button type="button" className="btn btn--primary" onClick={onWalk}>
            <Icon name="walk" size={18} />
            Walk inside
          </button>
          <button type="button" className="btn" onClick={onExplore}>
            <Icon name="expand" size={18} />
            Full screen
          </button>
        </div>
        <p className={styles.hint}>
          <Icon name="rotate" size={16} />
          Drag to turn the model, point at a part to see what it is
        </p>
      </div>
      <div className="panel side-right" data-reveal="right">
        <ModelControls controls={controls} />
      </div>
    </section>
  );
}
