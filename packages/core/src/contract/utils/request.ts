import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { PartOf } from "src/contract/types/internal/PartOf";
import type { RuntimeDefinition } from "src/contract/types/internal/RuntimeDefinition";
import type { Operation } from "src/contract/types/Operation";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";
import type { RequestDefinition } from "src/contract/types/RequestDefinition";
import type { Schema } from "src/contract/types/Schema";
import { createOperation } from "src/contract/utils/createOperation";

/**
 * A write.
 *
 * @example
 * ```ts
 * export default request({
 *   input: z.object({ id: FolderId, name: Name }),
 *   output: FolderSchema,
 *   fails: [],
 *   needs: [signedIn, plan("pro"), mine],
 *   holds: { thing: "folder", as: "one", id: "id", version: "revision" },
 *   twice: "harmless",
 *   soon: ({ id, name }) => ({ id, name }),
 * });
 * ```
 */
export function request<
  Input extends Schema<object>,
  Output extends Schema,
  const Fails extends Failure[],
  const Needs extends Guard[],
  const Soon extends PartOf<OutputOfSchema<Output>>,
>(
  definition: RequestDefinition<Input, Output, Fails, Needs, Soon>,
): Operation<"request", Input, Output, Fails, Needs, false>;

export function request(definition: RuntimeDefinition): Operation {
  return createOperation("request", false, definition);
}
