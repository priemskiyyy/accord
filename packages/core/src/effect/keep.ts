import { Effect } from "effect";
import { fromPlain } from "src/effect/fromPlain";
import type { EffectKeeper } from "src/effect/types/EffectKeeper";
import { keep as keepPlain } from "src/server/keep";
import type { Store } from "src/server/types/Store";

/**
 * The server's half of `once` and `limit`. The work gets `tx` from `given(once)`, and whatever it writes there is saved together with its answer, or not at all. When the request is stopped, the transaction is taken back.
 *
 * @example
 * ```ts
 * const guards: EffectGuards<Api> = {
 *   ...keep({
 *     store: postgres({ sql }),
 *     who: Effect.map(given(signedIn), ({ user }) => user.id),
 *   }),
 * };
 * ```
 */
export const keep = <Tx, Needed = never>({
  store,
  who,
}: {
  /** Where the answers and the counts are. */
  store: Store<Tx>;
  /** Whose key and whose limit it is. */
  who: Effect.Effect<string, never, Needed>;
}): EffectKeeper<Tx, Needed> => {
  const createHalves = (id: string) =>
    keepPlain<Tx, unknown>({ store, who: () => id });

  return {
    once: (told, next) =>
      Effect.flatMap(who, (id) => fromPlain(createHalves(id).once)(told, next)),
    limit: (told, next) =>
      Effect.flatMap(who, (id) =>
        fromPlain(createHalves(id).limit)(told, next),
      ),
  };
};
