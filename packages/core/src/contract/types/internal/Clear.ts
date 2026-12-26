import type { Hint } from "src/contract/types/Hint";

/**
 * A good answer that nobody can take for a refusal.
 *
 * Many a row has a column `status`. When it stays in an answer whose contract does not have it, a row that is "locked" would leave as the failure `locked`.
 */
export type Clear<Value, Fail> = [Fail] extends [never]
  ? Value
  : Value extends unknown[]
    ? Value
    : Value extends object
      ? "status" extends keyof Value
        ? Value
        : Value & {
            status?: Hint<"The contract has no `status` in this answer, and one that sounds like a failure would leave as that failure. Take it out of the row, or name it in the output">;
          }
      : Value;
