// One switch for all page motion. Starts from the OS setting (prefers-reduced-motion);
// the header toggle overrides it and is remembered in this browser.
const KEY = "motion";
const listeners = new Set();
const osReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const read = () => {
  const saved = localStorage.getItem(KEY);
  return saved ? saved === "reduced" : osReduced();
};

let reduced = read();

const apply = () => {
  document.documentElement.dataset.motion = reduced ? "reduced" : "full";
};

export const motionReduced = () => reduced;

export function setMotionReduced(next) {
  reduced = next;
  localStorage.setItem(KEY, next ? "reduced" : "full");
  apply();
  listeners.forEach((fn) => fn(reduced));
}

export function onMotionChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

apply();
