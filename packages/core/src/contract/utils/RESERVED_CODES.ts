import type { ReservedCode } from "src/contract/types/internal/ReservedCode";

const CODES = {
  ok: true,
  invalid: true,
  stopped: true,
  broken: true,
  unknown: true,
  pending: true,
} satisfies { [Code in ReservedCode]: true };

/** The names that no failure can have. */
export const RESERVED_CODES = new Set(Object.keys(CODES));
