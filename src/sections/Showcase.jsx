import { useEffect, useRef, useState } from "react";
import Icon from "../components/Icon";
import { showcase } from "../data/showcase";
import styles from "./Showcase.module.scss";

const DEFAULT_VIEW = showcase.views[0].name;
const allLayersOn = () => Object.fromEntries(showcase.layers.map((layer) => [layer.id, true]));
const showLayer = (viewer, layer, on) => layer.groups.forEach((group) => viewer.current?.setLayerVisible(group, on));

export default function Showcase({ viewer, active }) {
  const [view, setView] = useState(DEFAULT_VIEW);
  const [cutaway, setCutaway] = useState(false);
  const [layers, setLayers] = useState(allLayersOn);
  const viewButtons = useRef([]);

  // Leaving the section restores the defaults; App has already set the next section's view and cutaway.
  useEffect(() => {
    if (active) return;
    setView(DEFAULT_VIEW);
    setCutaway(false);
    setLayers(allLayersOn());
    showcase.layers.forEach((layer) => showLayer(viewer, layer, true));
  }, [active, viewer]);

  const chooseView = (name) => {
    setView(name);
    viewer.current?.goToView(name);
  };

  const onViewKeyDown = (event, index) => {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + showcase.views.length) % showcase.views.length;
    chooseView(showcase.views[next].name);
    viewButtons.current[next]?.focus();
  };

  const toggleCutaway = () => {
    viewer.current?.setCutaway(!cutaway);
    setCutaway(!cutaway);
  };

  const toggleLayer = (layer) => {
    const on = !layers[layer.id];
    showLayer(viewer, layer, on);
    setLayers({ ...layers, [layer.id]: on });
  };

  return (
    <section className={`section ${styles.section}`} id="showcase" aria-labelledby="showcase-title">
      <div className="card">
        <p className="eyebrow">04 · BIM model</p>
        <h2 id="showcase-title" className="section-title">Explore the model.</h2>
        <p className={styles.caption}>{showcase.caption}</p>
        <p className="lead">{showcase.description}</p>

        <h3 className={styles.label} id="showcase-views">Camera</h3>
        <div className={styles.views} role="radiogroup" aria-labelledby="showcase-views">
          {showcase.views.map((item, index) => (
            <button
              key={item.name}
              ref={(el) => { viewButtons.current[index] = el; }}
              type="button"
              role="radio"
              aria-checked={view === item.name}
              tabIndex={view === item.name ? 0 : -1}
              className={styles.chip}
              onClick={() => chooseView(item.name)}
              onKeyDown={(event) => onViewKeyDown(event, index)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button type="button" className={`btn ${styles.cutaway}`} aria-pressed={cutaway} onClick={toggleCutaway}>
          <Icon name="layers" size={18} />
          {cutaway ? "Show full building" : "Cut away the envelope"}
        </button>

        <fieldset className={styles.layers}>
          <legend className={styles.label}>Layers</legend>
          {showcase.layers.map((layer) => (
            <label key={layer.id}>
              <input type="checkbox" checked={layers[layer.id]} onChange={() => toggleLayer(layer)} />
              {layer.label}
            </label>
          ))}
        </fieldset>

        <p className={styles.hint}>
          <Icon name="rotate" size={16} />
          Drag the model to orbit · arrow keys rotate
        </p>
      </div>
    </section>
  );
}
