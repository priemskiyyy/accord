import type { SharedOptions } from "src/tanstack/types/internal/SharedOptions";
import type { PageOf } from "src/tanstack/types/PageOf";

/** The options of a long list, for `useInfiniteQuery` and `prefetchInfiniteQuery`. */
export type PagesQueryOptions<O> = SharedOptions & {
  queryFn: (context: {
    signal?: AbortSignal;
    pageParam: string | null;
  }) => Promise<PageOf<O>>;
  initialPageParam: string | null;
  getNextPageParam: (page: { next: string | null }) => string | null;
};
