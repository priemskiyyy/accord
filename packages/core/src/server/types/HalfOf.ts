import type { NameOf } from "src/contract/types/NameOf";
import type { OwnFail } from "src/contract/types/OwnFail";
import type { Answered } from "src/server/types/Answered";
import type { GivesOf } from "src/server/types/GivesOf";
import type { GuardInput } from "src/server/types/GuardInput";
import type { AfterOf } from "src/server/types/internal/AfterOf";
import type { Both } from "src/server/types/internal/Both";
import type { CheckedGives } from "src/server/types/internal/CheckedGives";
import type { Nothing } from "src/server/types/internal/Nothing";
import type { OptionsOf } from "src/server/types/internal/OptionsOf";
import type { ReadsOf } from "src/server/types/internal/ReadsOf";
import type { SendsOf } from "src/server/types/internal/SendsOf";
import type { Next } from "src/server/types/Next";

/**
 * The server's half of a guard. It refuses, or calls `next` with what it gives.
 *
 * A contract uses `limit` with many numbers, and one half answers for all of them. So the parts are taken from the union one by one, and never the function as a whole.
 *
 * @example
 * ```ts
 * const signedInHalf: HalfOf<typeof signedIn> = async ({ headers }, next) => {
 *   const session = await auth.api.getSession({ headers });
 *
 *   if (session === null) {
 *     return { status: "signedOut" };
 *   }
 *
 *   return next({ user: session.user });
 * };
 * ```
 */
export type HalfOf<One> = (
  told: GuardInput<OptionsOf<One>, SendsOf<One>, ReadsOf<One>> &
    Both<GivesOf<AfterOf<One>> | Nothing>,
  next: Next<CheckedGives<GivesOf<NameOf<One>>>>,
) => Promise<Answered | OwnFail<One>>;
