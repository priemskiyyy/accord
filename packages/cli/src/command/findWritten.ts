import path from "node:path";

/** What nobody writes by hand. */
const IGNORED = /(?:^|[/\\])(?:node_modules|dist|\..+)(?:[/\\]|$)/;

/** The file that somebody may have written by hand. Some systems say that something has changed, and not what: that may be anything in the folder. */
export const findWritten = (root: string, name: string | null) => {
  if (name === null) {
    return root;
  }

  if (IGNORED.test(name)) {
    return null;
  }

  return path.join(root, name);
};
