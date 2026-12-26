/** The changes of a text that Zod knows by name. */
export const CHANGES: { [name: string]: (text: string) => string } = {
  trim: (text) => text.trim(),
  toLowerCase: (text) => text.toLowerCase(),
  toUpperCase: (text) => text.toUpperCase(),
};
