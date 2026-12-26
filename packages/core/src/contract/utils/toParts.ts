/** What an object or a list is made of. TypeScript would call each part `any`. */
export const toParts = (value: object): [string, unknown][] =>
  Object.entries(value);
