import type { Effect } from "effect";
import type { NameOf } from "src/contract/types/NameOf";
import type { OwnFail } from "src/contract/types/OwnFail";
import type { EffectNext } from "src/effect/types/EffectNext";
import type { Given } from "src/effect/types/Given";
import type { Answered } from "src/server/types/Answered";
import type { GivesOf } from "src/server/types/GivesOf";
import type { GuardInput } from "src/server/types/GuardInput";
import type { AfterOf } from "src/server/types/internal/AfterOf";
import type { CheckedGives } from "src/server/types/internal/CheckedGives";
import type { OptionsOf } from "src/server/types/internal/OptionsOf";
import type { ReadsOf } from "src/server/types/internal/ReadsOf";
import type { SendsOf } from "src/server/types/internal/SendsOf";

/**
 * The server's half of a guard. It fails with a refusal, or runs `next` with what it gives. What the guards before it gave is in `given`.
 *
 * @example
 * ```ts
 * const mineHalf: EffectHalfOf<typeof mine, Folders> = Effect.fnUntraced(
 *   function* ({ input }, next) {
 *     const { user } = yield* given(signedIn);
 *     const folder = yield* Folders.find(input.id);
 *
 *     if (folder?.owner !== user.id) {
 *       return yield* refuse({ status: "folderNotFound" });
 *     }
 *
 *     return yield* next({ folder });
 *   },
 * );
 * ```
 */
export type EffectHalfOf<One, Needed = never> = (
  told: GuardInput<OptionsOf<One>, SendsOf<One>, ReadsOf<One>>,
  next: EffectNext<CheckedGives<GivesOf<NameOf<One>>>>,
) => Effect.Effect<Answered, OwnFail<One>, Given<AfterOf<One>> | Needed>;
