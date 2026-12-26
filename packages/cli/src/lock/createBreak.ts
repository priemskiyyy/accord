import { createExample, fits, mayFit } from "@priemskiyyy/accord/tools";
import type { Shape } from "@priemskiyyy/accord/tools";
import { createProbes } from "src/lock/createProbes";
import type { Break } from "src/lock/types/Break";

/** Two shapes that are not the same, with a value that shows it if there is one. */
export const createBreak = (from: Shape, to: Shape): Break => {
  const shown = createProbes(from, to).filter(
    (value) => fits(value, from) && !mayFit(value, to),
  );

  if (shown.length === 0) {
    return { at: "", value: createExample(from), isSure: false, rule: null };
  }

  return { at: "", value: shown[0], isSure: true, rule: null };
};
