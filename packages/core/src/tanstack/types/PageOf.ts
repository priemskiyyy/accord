import type { OutputOf } from "src/contract/types/OutputOf";

/** One part of a long list. */
export type PageOf<O> =
  OutputOf<O> extends { items: (infer Item)[] }
    ? { items: Item[]; next: string | null }
    : { items: unknown[]; next: string | null };
