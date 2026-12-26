import type { ClientCache } from "src/client/types/ClientCache";
import type { Change } from "src/contract/types/Change";
import { findThings } from "src/contract/utils/findThings";
import { touches } from "src/contract/utils/touches";
import { createOverlay } from "src/tanstack/createOverlay";
import { findHolding } from "src/tanstack/findHolding";
import { readTold } from "src/tanstack/readTold";
import type { CachedQuery } from "src/tanstack/types/CachedQuery";
import type { Write } from "src/tanstack/types/internal/Write";
import type { QueryClientLike } from "src/tanstack/types/QueryClientLike";

const ignore = (asking: Promise<void>) => {
  asking.catch(() => {
    // TanStack Query answers for its own requests, and tells each query what became of it.
  });
};

const isIn = (hashes: Set<string>) => ({
  predicate: ({ queryHash }: CachedQuery) => hashes.has(queryHash),
});

/**
 * The cache of an app that uses TanStack Query.
 *
 * After a write, the new thing is shown wherever it is on the screen. Reads that began before are given up, as they bring what was there before. Then everything that the write touches is asked again.
 *
 * @example
 * ```ts
 * const queryClient = new QueryClient();
 *
 * const client = createClient<Api>({
 *   url,
 *   who: () => session.user?.id ?? null,
 *   cache: tanstack({ client: queryClient }),
 * });
 * ```
 */
export const tanstack = ({
  client,
}: {
  client: QueryClientLike;
}): ClientCache => {
  const cache = client.getQueryCache();
  const overlay = createOverlay(client);
  let last = 0;

  const findTouched = (change: Change) =>
    cache.getAll().flatMap((query) => {
      const told = readTold(query);

      if (told === null || !touches(change, told)) {
        return [];
      }

      return [query.queryHash];
    });

  /** Reads of the same thing that are on their way, also where nothing is asked again. */
  const findReading = (write: Pick<Write, "who" | "holds">) =>
    findHolding(cache.getAll(), write).flatMap(({ query }) => {
      if (query.state.fetchStatus === "idle") {
        return [];
      }

      return [query.queryHash];
    });

  const giveUp = (hashes: Set<string>) => {
    ignore(client.cancelQueries(isIn(hashes)));
  };

  const askAgain = (hashes: Set<string>) => {
    ignore(client.invalidateQueries(isIn(hashes)));
  };

  /** The page of something that is gone. The server says what is there now. */
  const forget = (write: Pick<Write, "who" | "holds">, value: unknown) => {
    const ids = findThings(write, value).map(({ id }) => id);

    const pages = findHolding(cache.getAll(), write).flatMap(
      ({ query, told }) => {
        const [thing] = findThings(told, query.state.data);

        if (told.holds.as !== "one" || !ids.includes(thing?.id)) {
          return [];
        }

        return [query.queryHash];
      },
    );

    ignore(client.resetQueries(isIn(new Set(pages))));
  };

  const heard = (change: Change) => {
    const hashes = new Set(findTouched(change));

    giveUp(hashes);
    askAgain(hashes);
  };

  return {
    heard,
    begin: ({ ref: { path, operation }, who, input }) => {
      const { holds, soon } = operation;
      const change = { path, isGone: holds?.as === "gone" };

      if (holds === null) {
        return ({ kind }) => {
          if (kind !== "refused") {
            heard(change);
          }
        };
      }

      last += 1;

      const write = { order: last, who, holds };

      if (soon !== null) {
        overlay.add({ ...write, value: soon(input) });
      }

      return (ending) => {
        if (ending.kind === "refused" && soon === null) {
          return;
        }

        const hashes = new Set([...findTouched(change), ...findReading(write)]);

        giveUp(hashes);

        if (ending.kind === "saved") {
          overlay.settle(write, ending.value);

          if (change.isGone) {
            forget(write, ending.value);
          }
        } else {
          overlay.settle(write, null);
        }

        askAgain(hashes);
      };
    },
  };
};
