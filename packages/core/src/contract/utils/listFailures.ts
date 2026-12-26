import type { Operation } from "src/contract/types/Operation";

/** Every failure of an operation, in the order in which a server would come to it: those of its guards, and its own. */
export const listFailures = ({ needs, fails }: Operation) => [
  ...needs.flatMap((guard) => guard.fails),
  ...fails,
];
