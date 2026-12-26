import type { Told } from "src/tanstack/types/internal/Told";

/** What every query of Accord asks of TanStack Query. */
export type SharedOptions = {
  queryKey: unknown[];
  meta: { accord: Told };
  /** The client sends again by itself, and knows when it may. */
  retry: false;
  /** The client says that there is no network. Waiting for one would look like loading for ever. */
  networkMode: "always";
  /** TanStack Query turns it off for `always`. */
  refetchOnReconnect: true;
  /** What a write has touched while nobody looked is asked again when somebody looks. An app may have turned that off for its other queries. */
  refetchOnMount: true;
  /** An app may show the last value of its other queries in the meantime. Here it might be the one of somebody else. */
  placeholderData: () => undefined;
  /** Every answer has a status, and nothing is thrown. */
  throwOnError: false;
};
