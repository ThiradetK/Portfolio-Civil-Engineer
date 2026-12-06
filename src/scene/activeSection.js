// rects: [{ id, top, bottom }] in viewport pixels. Returns the id holding the viewport midpoint, else the nearest one.
// pageBottom (viewport-relative bottom of the page, optional): scrolled to the end, the last section is
// active even when it is too short for the midpoint to reach it (matches scrollBlend's clamp).
export function pickActiveSection(rects, viewportHeight, pageBottom = Infinity) {
  if (rects.length && pageBottom <= viewportHeight + 1) return rects[rects.length - 1].id;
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
