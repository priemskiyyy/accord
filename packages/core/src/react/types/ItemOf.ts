import type { OutputOf } from "src/contract/types/OutputOf";

/** One item of a long list. */
export type ItemOf<O> =
  OutputOf<O> extends { items: (infer Item)[] } ? Item : never;
