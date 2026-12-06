// The building's own scroll motion: it turns once over the whole page and lifts while turning.
const TURN = 2 * Math.PI;

// Page scroll progress (0..1) -> turntable angle in radians.
export const spinFor = (progress) => Math.min(Math.max(progress, 0), 1) * TURN;

// Nearest whole turn, so the model's own (SketchUp) camera views line up again.
export const parkedSpin = (angle) => Math.round(angle / TURN) * TURN;

// 0..1 lift from the turn still to go (radians): rises while it turns, settles as it catches up.
export const liftFor = (remaining) => Math.min(Math.abs(remaining) / 0.4, 1);
