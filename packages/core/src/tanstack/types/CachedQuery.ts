/** What is used of a query of TanStack Query. A real one fits. */
export type CachedQuery = {
  queryHash: string;
  meta?: { [name: string]: unknown } | undefined;
  state: { data: unknown; fetchStatus: string };
  setState: (state: { data: unknown; isInvalidated?: boolean }) => void;
};
