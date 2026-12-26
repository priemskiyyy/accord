import type { Ref } from "src/client/types/Ref";
import type { RefsOf } from "src/client/types/RefsOf";
import type { Tree } from "src/contract/types/Tree";
import { isOperation } from "src/contract/utils/isOperation";

type RuntimeRefs = { [name: string]: RuntimeRefs | Ref };

const nameAll = (tree: Tree, before: string): RuntimeRefs =>
  Object.fromEntries(
    Object.entries(tree).map(([name, one]): [string, RuntimeRefs | Ref] => {
      const path = `${before}${name}`;

      if (isOperation(one)) {
        return [name, { path, operation: one }];
      }

      return [name, nameAll(one, `${path}.`)];
    }),
  );

/**
 * Names every operation of a contract, for a script, a test or another server. An app has its hooks for that, and they load only what a screen uses.
 *
 * @example
 * ```ts
 * const { folders } = createRefs(api);
 *
 * const said = await client.ask(folders.rename, { id, name });
 * ```
 */
export function createRefs<T extends Tree>(api: T): RefsOf<T>;

export function createRefs(api: Tree) {
  return nameAll(api, "");
}
