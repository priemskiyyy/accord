/** What a hook and its file are called: `FoldersRename`. */
export const toName = (path: string) =>
  path
    .split(".")
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join("");
