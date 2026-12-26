/** Something that can have parts. The client of postgres.js is a function. */
export const isObject = (value: unknown): value is object => {
  if (typeof value === "function") {
    return true;
  }

  return typeof value === "object" && value !== null;
};
