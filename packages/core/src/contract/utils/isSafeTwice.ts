import type { Operation } from "src/contract/types/Operation";

/** Whether a second time would do the same as one. */
export const isSafeTwice = ({
  kind,
  twice,
  needs,
}: Pick<Operation, "kind" | "twice" | "needs">) =>
  kind === "query" ||
  twice === "harmless" ||
  needs.some(({ name }) => name === "once");
