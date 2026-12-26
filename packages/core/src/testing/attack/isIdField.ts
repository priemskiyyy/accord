import type { Operation } from "src/contract/types/Operation";

/** Whether a field holds an id, by its name: `id`, `folder` or `folderId`, where there are folders. */
export const isIdField = (
  name: string,
  operations: { operation: Operation }[],
) =>
  /(?:^i|I)d$/.test(name) ||
  operations.some(
    ({ operation: { holds } }) => name === holds?.id || name === holds?.thing,
  );
