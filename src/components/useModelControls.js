import { useCallback, useState } from "react";
import { showcase } from "../data/showcase";
import { STOPS } from "../scene/stops";

const fresh = () => ({
  view: showcase.views[0].name,
  cutaway: false,
  explode: STOPS.showcase.explode,
  time: STOPS.showcase.time,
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
    showcase.layers.forEach((layer) => showLayer(layer, true));
  }, [stage, showLayer]);

  return {
    ...state,
    reset,
    chooseView(view) {
      set({ view });
      stage.current?.goToView(view);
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
    toggleLayer(layer) {
      const on = !state.layers[layer.id];
      set({ layers: { ...state.layers, [layer.id]: on } });
      showLayer(layer, on);
    },
    highlight: (layer) => stage.current?.highlight(layer?.groups ?? null),
  };
}
