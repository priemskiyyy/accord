/** The folder of an operation: `folders.quotes` for `folders.quotes.add`. */
export const findHome = (path: string) =>
  path.split(".").slice(0, -1).join(".");
