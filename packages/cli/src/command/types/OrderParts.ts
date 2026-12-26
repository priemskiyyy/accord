import type { StressOrder } from "src/command/types/StressOrder";

/** What there is to say about each command. */
export type OrderParts = {
  help: Record<never, never>;
  generate: Record<never, never>;
  dev: Record<never, never>;
  check: { isJson: boolean };
  /** With `isForced`, the old apps may break. */
  release: { isForced: boolean };
  attack: { isJson: boolean; only: string[] | undefined };
  stress: StressOrder;
};
