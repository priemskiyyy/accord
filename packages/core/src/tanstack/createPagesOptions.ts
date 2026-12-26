import type { Client } from "src/client/types/Client";
import type { Ref } from "src/client/types/Ref";
import type { AnyPages } from "src/contract/types/AnyPages";
import { isFields } from "src/contract/utils/isFields";
import { askOrThrow } from "src/tanstack/askOrThrow";
import { createShared } from "src/tanstack/createShared";
import { readInput } from "src/tanstack/readInput";
import type { AskPagesOf } from "src/tanstack/types/AskPagesOf";
import type { SharedOptions } from "src/tanstack/types/internal/SharedOptions";
import type { PagesQueryOptions } from "src/tanstack/types/PagesQueryOptions";

type RuntimePagesOptions = SharedOptions & {
  initialPageParam: string | null;
  getNextPageParam: (page: { next: string | null }) => string | null;
  queryFn: (context: {
    signal?: AbortSignal;
    pageParam: string | null;
  }) => Promise<unknown>;
};

/**
 * The options of a long list, for everything that TanStack Query can do beside the hooks.
 *
 * @example
 * ```ts
 * await queryClient.prefetchInfiniteQuery(
 *   createPagesOptions(client, foldersQuotesList, { id }),
 * );
 * ```
 */
export function createPagesOptions<O extends AnyPages>(
  client: Client,
  ref: Ref<O>,
  input: AskPagesOf<O>,
): PagesQueryOptions<O>;

export function createPagesOptions(
  client: Client,
  ref: Ref,
  input: unknown,
): RuntimePagesOptions {
  const from = (cursor: string | null) => {
    if (!isFields(input)) {
      return input;
    }

    return { ...input, cursor };
  };

  const who = client.who();

  return {
    ...createShared(ref, who, "pages", readInput(client, ref, from(null))),
    initialPageParam: null,
    getNextPageParam: ({ next }) => next,
    queryFn: async ({ signal, pageParam }) =>
      askOrThrow(client, ref, { who, input: from(pageParam), signal }),
  };
}
