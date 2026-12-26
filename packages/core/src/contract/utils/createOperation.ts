import type { RuntimeDefinition } from "src/contract/types/internal/RuntimeDefinition";
import type { Kind } from "src/contract/types/Kind";
import type { Operation } from "src/contract/types/Operation";

/** An operation with everything in its place. What the types refuse is refused here as well, for whoever got around them. */
export const createOperation = <K extends Kind, Paged extends boolean>(
  kind: K,
  isPaged: Paged,
  {
    input,
    output,
    fails,
    needs,
    from = [],
    holds,
    twice,
    soon,
  }: RuntimeDefinition,
): Operation<
  K,
  Operation["input"],
  Operation["output"],
  Operation["fails"],
  Operation["needs"],
  Paged
> => {
  if (needs[0]?.isDoor !== true) {
    throw new Error(
      "Accord: Say who may come in first: a door, or `anyone`. This operation begins with neither.",
    );
  }

  if (soon !== undefined && holds === undefined) {
    throw new Error(
      "Accord: `soon` needs `holds`, or nobody knows where to show it.",
    );
  }

  return {
    kind,
    input,
    output,
    fails,
    needs,
    from,
    holds: holds ?? null,
    twice: twice ?? null,
    isPaged,
    soon: soon ?? null,
  };
};
