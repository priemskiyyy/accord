import type { OutputOf } from "src/contract/types/OutputOf";
import type { SharedOptions } from "src/tanstack/types/internal/SharedOptions";

/** The options of a query, for `useQuery`, `useSuspenseQuery` and `queryClient.query`. */
export type QueryOptions<O> = SharedOptions & {
  queryFn: (context: { signal?: AbortSignal }) => Promise<OutputOf<O>>;
};
