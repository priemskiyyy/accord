import { toVariable } from "src/contract/toVariable";
import type { Source } from "src/contract/types/Source";

/** What the generated files call something of their own. */
const TAKEN = ["operation", "useOne", "usePages", "useSend", "api"];

const findFolders = (path: string) => {
  const parts = path.split(".").slice(0, -1);

  return parts.map((_, at) => parts.slice(0, at + 1).join("."));
};

/** What is wrong with the names and places of a contract, all of it at once. */
export const findProblems = (sources: Source[]) => {
  const folders = new Set(sources.flatMap(({ path }) => findFolders(path)));

  const names = new Map(
    TAKEN.map((name) => [
      name.toLowerCase(),
      { variable: name, owner: "Accord itself" },
    ]),
  );

  return sources.flatMap(({ file, path, operation }) => {
    const problems: string[] = [];
    const variable = toVariable(path);
    // Windows and macOS write `useFoldersReName.ts` over `useFoldersRename.ts`.
    const other = names.get(variable.toLowerCase());

    names.set(variable.toLowerCase(), { variable, owner: file });

    if (!path.split(".").every((part) => /^[a-z]\w*$/i.test(part))) {
      problems.push(
        `${file} has a name that cannot be a part of an address. Use letters, digits and "-", and begin with a letter.`,
      );
    }

    if (!path.includes(".")) {
      problems.push(
        `${file} lies loose. An operation needs a folder, because the folder says what a write changes.`,
      );
    }

    if (other !== undefined) {
      const where =
        other.variable === variable
          ? ""
          : ", where nobody looks at big letters";

      problems.push(
        `${file} would have the same name in code as ${other.owner}${where}.`,
      );
    }

    if (folders.has(path)) {
      problems.push(`${file} has the name of a folder.`);
    }

    for (const folder of operation.from) {
      if (!folders.has(folder)) {
        problems.push(
          `${file} says from: ["${folder}"], and there is no such folder.`,
        );
      }
    }

    return problems;
  });
};
