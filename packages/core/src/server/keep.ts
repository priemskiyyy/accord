import type { Answer } from "src/contract/types/Answer";
import { parseRate } from "src/guards/parseRate";
import type { Rate } from "src/guards/types/Rate";
import { findTrap } from "src/server/findTrap";
import { hashText } from "src/server/hashText";
import { sortFields } from "src/server/sortFields";
import type { RuntimeNext } from "src/server/types/internal/RuntimeNext";
import type { RuntimeTold } from "src/server/types/internal/RuntimeTold";
import type { Keeper } from "src/server/types/Keeper";
import type { Store } from "src/server/types/Store";

/** The same text for the same input. What nobody should send is refused before the work, and so it is never kept. */
const toKnown = (body: unknown) => {
  if (findTrap(body) !== null) {
    return null;
  }

  return sortFields(body);
};

/**
 * The server's half of `once` and `limit`. The work gets `tx`, and whatever it writes there is saved together with its answer, or not at all.
 *
 * @example
 * ```ts
 * const guards: Guards<Api> = {
 *   ...keep({ store: postgres({ sql }), who: ({ user }) => user.id }),
 * };
 * ```
 */
export function keep<Tx, Given>(options: {
  /** Where the answers and the counts are. */
  store: Store<Tx>;
  /** Whose key and whose limit it is, from what the guards before gave. */
  who: (given: Given) => string;
}): Keeper<Tx, Given>;

export function keep({
  store,
  who,
}: {
  store: Store<unknown>;
  who: (given: unknown) => string;
}): { once: unknown; limit: unknown } {
  return {
    once: async (
      told: RuntimeTold & { sent: { key: string } },
      next: RuntimeNext,
    ) => {
      let mine: Answer | null = null;

      const key = JSON.stringify([who(told), told.operation, told.sent.key]);

      const kept = await store.once(
        {
          key,
          // What was sent may be a password, and the store has only to know it again. The key is another one each time, so the same password never looks the same.
          input: await hashText(JSON.stringify([key, toKnown(told.body)])),
        },
        async (tx) => {
          // A store that finds out late that somebody was quicker takes everything back, and begins again.
          mine = await next.anew({ tx });

          return mine;
        },
      );

      if (!("answer" in kept)) {
        return kept;
      }

      if (kept.status === "again") {
        return next.replay(kept.answer.body["value"]);
      }

      // The very answer that `next` made, and not what a store made of it.
      return mine;
    },
    limit: async (told: RuntimeTold & { options: Rate }, next: RuntimeNext) => {
      const rate = parseRate(told.options);

      if (rate === null) {
        throw new Error(`Accord: "${told.options}" is no limit.`);
      }

      const until = await store.limit({
        name: JSON.stringify([who(told), told.operation]),
        ...rate,
      });

      if (until !== null) {
        return { status: "limited", until: new Date(until).toISOString() };
      }

      return next({});
    },
  };
}
