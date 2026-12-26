import { readdir } from "node:fs/promises";
import path from "node:path";
import { readText } from "src/files/readText";
import { MARK } from "src/generate/MARK";

const listHooks = async (folder: string) => {
  try {
    return await readdir(folder);
  } catch {
    // There is no such folder yet, and so nothing is left over in it.
    return [];
  }
};

/** The hooks of operations that do not exist any more. A file that somebody else has written is none. */
export const findLeftOver = async (
  folder: string,
  files: Map<string, string>,
) => {
  const all = await listHooks(path.join(folder, "hooks"));
  const left: string[] = [];

  for (const name of [...all].sort()) {
    const file = `hooks/${name}`;

    if (files.has(file)) {
      continue;
    }

    const text = await readText(path.join(folder, file));

    if (text?.startsWith(`// ${MARK}`) === true) {
      left.push(file);
    }
  }

  return left;
};
