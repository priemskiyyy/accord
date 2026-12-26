import { createFits } from "src/contract/shape/createFits";
import { createRule } from "src/contract/shape/createRule";
import { isSteady } from "src/contract/shape/isSteady";

/** Whether a value could be allowed by a shape. Only when nothing at all speaks for it, the answer is no. So `!mayFit` is sure, as `fits` is sure for the other side. */
export const mayFit = createFits({
  obeys: (text, rule) =>
    rule.startsWith("format:") || createRule(rule).test(text),
  // 0.3 / 0.1 is not 3 in a computer.
  isStep: (value, step) =>
    Math.abs(value / step - Math.round(value / step)) < 1e-6,
  // Whoever changes a value first may make one of it that is allowed.
  holds: (checks, value, isInside) =>
    isInside || !checks.every((check) => isSteady(check, value)),
  isUnclearFine: true,
});
