import { toName } from "src/contract/toName";

/** What an operation is called in a file: `foldersRename`. */
export const toVariable = (path: string) => {
  const name = toName(path);

  return `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
};
