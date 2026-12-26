import path from "node:path";
import { findLeftOver } from "src/files/findLeftOver";
import { readText } from "src/files/readText";

/** The generated files that are not what the contract says now. */
export const findOld = async (folder: string, files: Map<string, string>) => {
  const old: string[] = [];

  for (const [name, text] of files) {
    if ((await readText(path.join(folder, name))) !== text) {
      old.push(name);
    }
  }

  return [...old, ...(await findLeftOver(folder, files))];
};
