import type { OrderParts } from "src/command/types/OrderParts";

/** An order of one command, or of several. */
export type OrderOf<Type extends keyof OrderParts> = {
  [Each in Type]: { type: Each } & OrderParts[Each];
}[Type];
