import Heading from "../components/Heading";
import Icon from "../components/Icon";
import ModelControls from "../components/ModelControls";
import { showcase } from "../data/showcase";
import styles from "./Showcase.module.scss";

export default function Showcase({ controls, onExplore, exploreRef }) {
  return (
    <section className={`section ${styles.showcase}`} id="showcase" data-stop="showcase" aria-labelledby="showcase-title">
      <div className="panel side-left" data-reveal="left">
        <Heading id="showcase-title">Take the building apart.</Heading>
        <p className={styles.caption}>{showcase.caption}</p>
        <p className="lead">{showcase.description}</p>
        <button ref={exploreRef} type="button" className="btn btn--primary" onClick={onExplore}>
          <Icon name="expand" size={18} />
          Open full screen
        </button>
        <p className={styles.hint}>
          <Icon name="rotate" size={16} />
          Drag to turn the model, point at a part to see its size
        </p>
      </div>
      <div className="panel side-right" data-reveal="right">
        <ModelControls controls={controls} />
      </div>
    </section>
  );
}
