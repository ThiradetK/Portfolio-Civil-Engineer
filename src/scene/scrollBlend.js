// Where the camera sits between two section views for the current scroll position.
// rects: [{ id, top, bottom }] in page order; returns { from, to, t } or null.
// Linear in scroll distance, so every wheel step turns the model a little; the viewer's
// damped follow turns those steps into one smooth glide.
export function scrollBlend(rects, viewportHeight) {
  if (!rects.length) return null;
  const middle = viewportHeight / 2;
  const centres = rects.map((r) => (r.top + r.bottom) / 2);
  if (middle <= centres[0]) return { from: rects[0].id, to: rects[0].id, t: 0 };
  for (let i = 0; i < rects.length - 1; i++) {
    if (middle > centres[i + 1]) continue;
    const t = (middle - centres[i]) / (centres[i + 1] - centres[i]);
    return { from: rects[i].id, to: rects[i + 1].id, t };
  }
  const last = rects[rects.length - 1].id;
  return { from: last, to: last, t: 0 };
}
