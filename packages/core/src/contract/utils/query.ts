import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { RuntimeDefinition } from "src/contract/types/internal/RuntimeDefinition";
import type { Operation } from "src/contract/types/Operation";
import type { QueryDefinition } from "src/contract/types/QueryDefinition";
import type { Schema } from "src/contract/types/Schema";
import { createOperation } from "src/contract/utils/createOperation";

/**
 * A read.
 *
 * @example
 * ```ts
 * export default query({
 *   input: z.object({ id: FolderId }),
 *   output: FolderSchema,
 *   fails: [],
 *   needs: [signedIn, mine],
 *   holds: { thing: "folder", as: "one", id: "id" },
 * });
 * ```
 */
export function query<
  Input extends Schema<object>,
  Output extends Schema,
  const Fails extends Failure[],
  const Needs extends Guard[],
>(
  definition: QueryDefinition<Input, Output, Fails, Needs>,
): Operation<"query", Input, Output, Fails, Needs, false>;

export function query(definition: RuntimeDefinition): Operation {
  return createOperation("query", false, definition);
}
