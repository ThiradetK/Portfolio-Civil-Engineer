import { useCallback, useState } from "react";
import { showcase } from "../data/showcase";
import { TOP } from "../building/plan";
import { STOPS } from "../scene/stops";

const fresh = () => ({
  view: showcase.views[0].name,
  cutaway: false,
  explode: STOPS.showcase.explode,
  time: STOPS.showcase.time,
  xray: STOPS.showcase.xray,
  slice: TOP,
  rain: false,
  layers: Object.fromEntries(showcase.layers.map((layer) => [layer.id, true])),
});

// What the visitor has set in the BIM section, and the matching calls on the 3D stage.
export function useModelControls(stage) {
  const [state, setState] = useState(fresh);
  const set = (change) => setState((before) => ({ ...before, ...change }));
  const showLayer = useCallback((layer, on) => layer.groups.forEach((group) => stage.current?.setLayerVisible(group, on)), [stage]);

  // Back to the section's defaults; the page puts the stage itself on the next stop.
  const reset = useCallback(() => {
    setState(fresh());
    stage.current?.highlight(null);
    stage.current?.setRain(false);
    showcase.layers.forEach((layer) => showLayer(layer, true));
  }, [stage, showLayer]);

  return {
    ...state,
    reset,
    // Some views only make sense with the X-ray on: they bring it along.
    chooseView({ name, xray }) {
      set(xray === undefined ? { view: name } : { view: name, xray });
      stage.current?.goToView(name);
      if (xray !== undefined) stage.current?.setXray(xray);
    },
    toggleCutaway() {
      set({ cutaway: !state.cutaway });
      stage.current?.setCut(state.cutaway ? 0 : 1);
    },
    setExplode(explode) {
      set({ explode });
      stage.current?.setExplode(explode);
    },
    setTime(time) {
      set({ time });
      stage.current?.setTime(time);
    },
    setXray(xray) {
      set({ xray });
      stage.current?.setXray(xray);
    },
    setSlice(slice) {
      set({ slice });
      stage.current?.setSlice(slice);
    },
    toggleRain() {
      set({ rain: !state.rain });
      stage.current?.setRain(!state.rain);
    },
    toggleLayer(layer) {
      const on = !state.layers[layer.id];
      set({ layers: { ...state.layers, [layer.id]: on } });
      showLayer(layer, on);
    },
    highlight: (layer) => stage.current?.highlight(layer?.groups ?? null),
  };
}
