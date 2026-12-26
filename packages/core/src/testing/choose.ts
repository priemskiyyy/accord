/** The operations that somebody wants to try, and all of them when nobody said which. */
export const choose = <One extends { path: string }>(
  operations: One[],
  only: string[] | undefined,
) => {
  if (only === undefined) {
    return operations;
  }

  const lost = only.find(
    (path) => !operations.some((one) => one.path === path),
  );

  if (lost !== undefined) {
    throw new Error(`Accord: there is no "${lost}" in this contract.`);
  }

  return operations.filter(({ path }) => only.includes(path));
};
