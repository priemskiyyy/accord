import type { Found } from "src/lock/types/Found";

/** One line for each thing, with the operations below each other. */
export const formatFound = (found: Found[]) => {
  const wide = Math.max(0, ...found.map(({ path }) => path.length));

  return found
    .map(
      ({ level, path, what }) =>
        `${level.padEnd(6)}  ${path.padEnd(wide)}  ${what}`,
    )
    .join("\n");
};
