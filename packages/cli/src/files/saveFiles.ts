import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { findLeftOver } from "src/files/findLeftOver";
import { isGenerated } from "src/files/isGenerated";
import { readText } from "src/files/readText";

/** Writes what is new, and takes away the hooks of operations that are gone. It says which ones, and touches nothing that somebody else has written. */
export const saveFiles = async (folder: string, files: Map<string, string>) => {
  const changed: [string, string][] = [];

  // Looks at all of them first, so that it writes everything or nothing.
  for (const [name, text] of files) {
    const had = await readText(path.join(folder, name));

    if (had !== null && !isGenerated(had)) {
      throw new Error(
        `${path.join(folder, name)} was not written by Accord. Move it away, or choose another folder for "out".`,
      );
    }

    if (had !== text) {
      changed.push([name, text]);
    }
  }

  const gone = await findLeftOver(folder, files);

  for (const [name, text] of changed) {
    const file = path.join(folder, name);

    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
  }

  for (const name of gone) {
    await rm(path.join(folder, name));
  }

  return { written: changed.map(([name]) => name), gone };
};
