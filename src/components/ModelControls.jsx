import { useRef } from "react";
import Icon from "./Icon";
import { showcase } from "../data/showcase";
import { clock } from "../scene/sun";
import styles from "./ModelControls.module.scss";

const DAY = { from: 5, to: 19 };

// Camera, exploded view, sun and layers. `controls` comes from useModelControls.
export default function ModelControls({ controls, compact = false }) {
  const { view, cutaway, explode, time, layers } = controls;
  const viewButtons = useRef([]);

  const onViewKeyDown = (event, index) => {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + showcase.views.length) % showcase.views.length;
    controls.chooseView(showcase.views[next].name);
    viewButtons.current[next]?.focus();
  };

  return (
    <div className={styles.controls} data-compact={compact || undefined}>
      <div className={styles.views} role="radiogroup" aria-label="Camera">
        {showcase.views.map((item, index) => (
          <button
            key={item.name}
            ref={(el) => { viewButtons.current[index] = el; }}
            type="button"
            role="radio"
            aria-checked={view === item.name}
            tabIndex={view === item.name ? 0 : -1}
            className={styles.chip}
            onClick={() => controls.chooseView(item.name)}
            onKeyDown={(event) => onViewKeyDown(event, index)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className={styles.sliders}>
        <label className={styles.slider} style={{ "--fill": explode }}>
          <span>Pull apart</span>
          <output>{Math.round(explode * 100)}%</output>
          <input type="range" min="0" max="1" step="0.01" value={explode} onChange={(event) => controls.setExplode(Number(event.target.value))} />
        </label>
        <label className={styles.slider} style={{ "--fill": (time - DAY.from) / (DAY.to - DAY.from) }}>
          <span>Time of day</span>
          <output>{clock(time)}</output>
          <input
            type="range"
            min={DAY.from}
            max={DAY.to}
            step="0.05"
            value={time}
            aria-valuetext={clock(time)}
            onChange={(event) => controls.setTime(Number(event.target.value))}
          />
        </label>
      </div>

      <button type="button" className={`btn ${styles.cutaway}`} aria-pressed={cutaway} onClick={controls.toggleCutaway}>
        <Icon name="layers" size={18} />
        {cutaway ? "Put the walls back" : "Take the walls off"}
      </button>

      {!compact && (
        <fieldset className={styles.layers}>
          <legend className="sr-only">Layers</legend>
          {showcase.layers.map((layer) => (
            <label
              key={layer.id}
              onPointerEnter={() => controls.highlight(layer)}
              onPointerLeave={() => controls.highlight(null)}
            >
              <input
                type="checkbox"
                checked={layers[layer.id]}
                onChange={() => controls.toggleLayer(layer)}
                onFocus={(event) => event.target.matches(":focus-visible") && controls.highlight(layer)}
                onBlur={() => controls.highlight(null)}
              />
              {layer.label}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
