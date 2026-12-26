/** JSON for a header. `fetch` throws at every letter beyond Latin, and JSON can write each of them in another way. */
export const toHeader = (value: unknown) =>
  JSON.stringify(value).replaceAll(
    /[^\u0020-\u007E]/g,
    (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
