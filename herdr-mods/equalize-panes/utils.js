import { ACROSS, LENGTH, TOLERANCE_CELLS } from "./config.js";

const same = (values) => Math.max(...values) - Math.min(...values) <= TOLERANCE_CELLS;

export function axisOf(sizes) {
  if (sizes.length < 2) return null;
  if (same(sizes.map((size) => size[ACROSS.row]))) return "row";
  if (same(sizes.map((size) => size[ACROSS.column]))) return "column";
  return null;
}

export function nextMove(lengths) {
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const target = Math.floor(total / lengths.length);
  for (let border = 0; border < lengths.length - 1; border++) {
    const cells = target - lengths[border];
    if (Math.abs(cells) > TOLERANCE_CELLS) return { border, cells };
  }
  return null;
}

export const lengthsOf = (sizes, axis) => sizes.map((size) => size[LENGTH[axis]]);
