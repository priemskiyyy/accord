import type { Flat } from "src/contract/types/internal/Flat";
import type { once } from "src/guards/once";
import type { Rate } from "src/guards/types/Rate";
import type { Answered } from "src/server/types/Answered";
import type { GuardInput } from "src/server/types/GuardInput";
import type { Nothing } from "src/server/types/internal/Nothing";
import type { Next } from "src/server/types/Next";

type OnceSends = ReturnType<typeof once>["sends"];

/**
 * The server's half of `once` and of `limit`.
 *
 * TypeScript finds `Given` in the place where they stand: from `once`, whose input is the same type here and there, so that only what the guards give is left. The mapped type at `limit` counts less, and is for a contract without `once`.
 *
 * And they are two types, not one. TypeScript finds nothing in a place that lacks one of the two and has other guards.
 */
export type Keeper<Tx, Given> = {
  once: (
    told: GuardInput<null, OnceSends, null> & Given,
    next: Next<{ tx: Tx }>,
  ) => Promise<Answered | { status: "underWay" } | { status: "keyReused" }>;
} & {
  limit: (
    told: GuardInput<Rate, null, null> & Flat<Given>,
    next: Next<Nothing>,
  ) => Promise<Answered | { status: "limited"; until: string }>;
};
