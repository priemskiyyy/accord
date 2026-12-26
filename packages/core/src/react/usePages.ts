import { useInfiniteQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import type { Ref } from "src/client/types/Ref";
import type { AnyPages } from "src/contract/types/AnyPages";
import type { Operation } from "src/contract/types/Operation";
import type { PagesAsked } from "src/react/types/PagesAsked";
import { useAgain } from "src/react/useAgain";
import { useClient } from "src/react/useClient";
import { createPagesOptions } from "src/tanstack/createPagesOptions";
import { readRefusal } from "src/tanstack/readRefusal";
import type { AskPagesOf } from "src/tanstack/types/AskPagesOf";
import { view } from "src/tanstack/view";

/** A list that changes all the time is asked again all the time, and somebody else may press once more. */
const TURNS = 3;

const countParts = (data: { pages: unknown[] } | undefined) =>
  data?.pages.length ?? 0;

/**
 * What the hook of a long list does. With `null` nothing is asked yet.
 *
 * @example
 * ```tsx
 * const quotes = usePages(foldersQuotesList, { id });
 * ```
 */
export function usePages<O extends AnyPages>(
  ref: Ref<O>,
  input: AskPagesOf<O> | null,
): PagesAsked<O>;

export function usePages(ref: Ref<AnyPages>, input: unknown) {
  const client = useClient();
  const isAsked = input !== null;

  const {
    data,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useInfiniteQuery({
    ...createPagesOptions<AnyPages>(client, ref, input),
    enabled: isAsked,
  });

  const items = useMemo(
    () => data?.pages.flatMap((page) => page.items),
    [data],
  );

  const again = useAgain({ refetch, isAsked });

  const count = countParts(data);

  /** Joins what is on its way. When that was a read of what is there, or a change came in between, the next part is still missing. */
  const more = useCallback(async () => {
    for (let turn = 0; turn < TURNS; turn += 1) {
      const now = await fetchNextPage({ cancelRefetch: false });

      if (now.isError || !now.hasNextPage || countParts(now.data) > count) {
        return;
      }
    }
  }, [count, fetchNextPage]);

  return {
    ...view<Operation>({
      data: items,
      // What is there is as good as before when only the next part has failed.
      error: isFetchNextPageError ? null : error,
    }),
    again,
    more: hasNextPage && !isFetchingNextPage ? more : undefined,
    moreFailed: isFetchNextPageError ? readRefusal(error)?.said : undefined,
  };
}
