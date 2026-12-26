import { CHANGES } from "src/contract/shape/CHANGES";
import { CIRCLE } from "src/contract/shape/CIRCLE";
import { createFits } from "src/contract/shape/createFits";
import { createRule } from "src/contract/shape/createRule";
import { isSteady } from "src/contract/shape/isSteady";

/** A schema that holds itself allows what is written, and a change allows what it would leave as it is. */
const isHeldBy = (check: string, value: unknown) => {
  if (check.startsWith(CIRCLE)) {
    return true;
  }

  return Object.hasOwn(CHANGES, check) && isSteady(check, value);
};

/** Whether a value is allowed by a shape. Where nobody can say, the answer is no. */
export const fits = createFits({
  obeys: (text, rule) => {
    if (rule === "format:uri") {
      return URL.canParse(text);
    }

    return !rule.startsWith("format:") && createRule(rule).test(text);
  },
  isStep: (value, step) => Number.isInteger(value / step),
  holds: (checks, value, isInside) =>
    isInside && checks.every((check) => isHeldBy(check, value)),
  isUnclearFine: false,
});
