// Where the camera sits between two section views for the current scroll position.
// rects: [{ id, top, bottom }] in page order; returns { from, to, t } or null.
// The camera rests while a section's centre is near the viewport middle (first and
// last 20% of the gap), then eases to the next view, so it settles while you read.
const HOLD = 0.2;

const smoothstep = (x) => x * x * (3 - 2 * x);

export function scrollBlend(rects, viewportHeight) {
  if (!rects.length) return null;
  const middle = viewportHeight / 2;
  const centres = rects.map((r) => (r.top + r.bottom) / 2);
  if (middle <= centres[0]) return { from: rects[0].id, to: rects[0].id, t: 0 };
  for (let i = 0; i < rects.length - 1; i++) {
    if (middle > centres[i + 1]) continue;
    const raw = (middle - centres[i]) / (centres[i + 1] - centres[i]);
    const x = Math.min(Math.max((raw - HOLD) / (1 - 2 * HOLD), 0), 1);
    return { from: rects[i].id, to: rects[i + 1].id, t: smoothstep(x) };
  }
  const last = rects[rects.length - 1].id;
  return { from: last, to: last, t: 0 };
}
