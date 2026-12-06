// rects: [{ id, top, bottom }] in viewport pixels. Returns the id holding the viewport midpoint, else the nearest one.
export function pickActiveSection(rects, viewportHeight) {
  const mid = viewportHeight / 2;
  let best = null;
  let bestDistance = Infinity;
  for (const { id, top, bottom } of rects) {
    if (top <= mid && bottom > mid) return id;
    const distance = Math.min(Math.abs(top - mid), Math.abs(bottom - mid));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = id;
    }
  }
  return best;
}
