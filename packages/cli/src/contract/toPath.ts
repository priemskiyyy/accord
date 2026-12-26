const toCamel = (text: string) =>
  text.replaceAll(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

/** The place of a file is the name of its operation: `folders/share-link.ts` is `folders.shareLink`. */
export const toPath = (file: string) =>
  file.replace(/\.ts$/, "").split("/").map(toCamel).join(".");
