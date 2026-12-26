import type { Operation } from "src/contract/types/Operation";

/** What every kind of operation is told, as the code sees it. */
export type RuntimeDefinition = Pick<
  Operation,
  "input" | "output" | "fails" | "needs"
> & {
  from?: Operation["from"];
  holds?: NonNullable<Operation["holds"]>;
  twice?: NonNullable<Operation["twice"]>;
  soon?: NonNullable<Operation["soon"]>;
};
