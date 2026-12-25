// Weak graphics: trade sharpness for smoothness, one step at a time, and take it back when there is room.
// Slow frames alone prove nothing: a browser saving power holds itself to 30 a second whatever it draws.
// So the drawing itself is timed before anything changes.
const FEWEST = 0.8; // canvas pixels per page pixel
const STEP = 0.8;
const SLOW = 1 / 38; // seconds from frame to frame; steadily slower than this and something is holding it up
const QUICK = 12; // ms; a drawing this quick is not what holds it up
const BUDGET = 11; // ms one drawing may take once it is sharper
const WAIT = 10; // seconds before looking again

export function createSharpness(best) {
  let clock = 0, slow = 0, muted = 0, wait = WAIT, nextLook = WAIT;
  return {
    ratio: best,
    weak: false, // cannot keep up even with the fewest pixels
    // Call once a frame with the seconds since the last one; true when `ratio` changed. `drawTime` draws
    // the picture and returns the milliseconds that took, so it is only called when the answer matters.
    frame(took, drawTime) {
      clock += took;
      if (took > SLOW && took < 0.4) slow++;
      else if (slow) slow--;
      const before = this.ratio;
      if (slow > 20) {
        slow = 0;
        if (clock < muted) return false;
        if (drawTime() <= QUICK) muted = clock + WAIT;
        else if (before > FEWEST) this.ratio = Math.max(before * STEP, FEWEST);
        else this.weak = true;
        nextLook = clock + wait;
      } else if ((before < best || this.weak) && clock > nextLook) {
        const sharper = Math.min(before / STEP, best), room = drawTime() * (sharper / before) ** 2 < BUDGET;
        if (room) {
          this.ratio = sharper;
          this.weak = false;
        }
        wait = room ? WAIT : wait * 2; // each look costs a moment: fewer and fewer on a device that stays slow
        nextLook = clock + wait;
      }
      return this.ratio !== before;
    },
  };
}
