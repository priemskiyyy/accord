import { toVariable } from "src/contract/toVariable";
import type { Source } from "src/contract/types/Source";
import { createImport } from "src/generate/createImport";
import { MARK } from "src/generate/MARK";
import type { Plan } from "src/generate/types/Plan";

type Named = { [name: string]: string | Named };

/** Puts the variables into the folders of their operations. */
const createTree = (sources: Source[]) => {
  const tree: Named = {};

  for (const { path } of sources) {
    const end = path.lastIndexOf(".");
    let folder = tree;

    for (const part of path.slice(0, end).split(".")) {
      const had = folder[part];
      const next: Named = typeof had === "object" ? had : {};

      folder[part] = next;
      folder = next;
    }

    folder[path.slice(end + 1)] = toVariable(path);
  }

  return tree;
};

const writeTree = (tree: Named, deep = 1): string => {
  const lines = Object.entries(tree).map(([name, one]) => {
    const value = typeof one === "string" ? one : writeTree(one, deep + 1);

    return `${"  ".repeat(deep)}${name}: ${value},`;
  });

  return ["{", ...lines, `${"  ".repeat(deep - 1)}}`].join("\n");
};

/** The whole contract as one tree, for the server and for the type of the client. */
export const createApiFile = (sources: Source[], plan: Plan) =>
  [
    `// ${MARK}. Do not edit.`,
    ...sources.map(({ file, path }) =>
      createImport(toVariable(path), file, plan),
    ),
    "",
    `export const api = ${writeTree(createTree(sources))};`,
    "",
    "export type Api = typeof api;",
    "",
  ].join("\n");
