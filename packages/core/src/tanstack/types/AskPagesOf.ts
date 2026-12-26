import type { AskOf } from "src/contract/types/AskOf";
import type { Flat } from "src/contract/types/internal/Flat";

/** The input of a long list. Where the next part begins is not the app's business. */
export type AskPagesOf<O> = WithoutCursor<AskOf<O>>;

type WithoutCursor<Ask> = unknown extends Ask
  ? unknown
  : Flat<Omit<Ask, "cursor">>;
