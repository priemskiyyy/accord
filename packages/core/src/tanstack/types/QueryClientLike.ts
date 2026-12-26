import type { CachedQuery } from "src/tanstack/types/CachedQuery";

type Filters = { predicate: (query: CachedQuery) => boolean };

/** What is used of a `QueryClient`. A real one fits, of every framework that TanStack Query is made for. */
export type QueryClientLike = {
  getQueryCache: () => {
    getAll: () => CachedQuery[];
    subscribe: (
      listen: (event: {
        type: string;
        query: CachedQuery;
        action?: { type: string };
      }) => void,
    ) => () => void;
  };
  cancelQueries: (filters: Filters) => Promise<void>;
  resetQueries: (filters: Filters) => Promise<void>;
  invalidateQueries: (filters: Filters) => Promise<void>;
};
