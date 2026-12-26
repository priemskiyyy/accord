import type { OrderOf } from "src/command/types/OrderOf";
import type { OrderParts } from "src/command/types/OrderParts";

/** What somebody typed behind `accord`. */
export type Order = OrderOf<keyof OrderParts>;
