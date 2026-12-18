const TOP_STROKE = "g";
const PENDING = "pending";
const STROKES = {
  j: "down",
  down: "down",
  k: "up",
  up: "up",
  "shift-g": "bottom",
  "ctrl-d": "pageDown",
  "ctrl-u": "pageUp",
};

export const HALF_PAGE = 5;
export const MOTION_PENDING = PENDING;

export function createMotion() {
  let afterG = false;
  return {
    feed(keystroke) {
      const wasG = afterG;
      afterG = false;
      if (keystroke !== TOP_STROKE) return STROKES[keystroke] ?? null;
      if (wasG) return "top";
      afterG = true;
      return PENDING;
    },
  };
}

export function target(motion, at, count) {
  const offsets = { down: at + 1, up: at - 1, pageDown: at + HALF_PAGE, pageUp: at - HALF_PAGE, top: 0, bottom: count - 1 };
  return Math.max(0, Math.min(offsets[motion], count - 1));
}
