import type { Operation } from "src/contract/types/Operation";
import type { Tree } from "src/contract/types/Tree";
import { isOperation } from "src/contract/utils/isOperation";

/** Every operation of a tree with its path, in the order in which they stand there. */
export const list = (tree: Tree, before = ""): [string, Operation][] =>
  Object.entries(tree).flatMap(([name, one]): [string, Operation][] => {
    const path = `${before}${name}`;

    // It becomes a part of an address, and of the name of a hook.
    if (!/^[a-z]\w*$/i.test(name)) {
      throw new Error(
        `Accord: "${path}" is no name for an operation or a folder. Use letters and digits, and begin with a letter.`,
      );
    }

    if (isOperation(one)) {
      return [[path, one]];
    }

    return list(one, `${path}.`);
  });
