import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { RuntimeDefinition } from "src/contract/types/internal/RuntimeDefinition";
import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import type { Operation } from "src/contract/types/Operation";
import type { PagesDefinition } from "src/contract/types/PagesDefinition";
import type { PagesInput } from "src/contract/types/PagesInput";
import type { PagesOutput } from "src/contract/types/PagesOutput";
import type { Schema } from "src/contract/types/Schema";
import { createOperation } from "src/contract/utils/createOperation";
import { createPagesSchemas } from "src/contract/zod/createPagesSchemas";

/**
 * A long list, a part at a time. The work answers `{ items, next }`, where `next` is the cursor of the next part, or `null` at the end.
 *
 * @example
 * ```ts
 * export default pages({
 *   input: z.object({ id: FolderId }),
 *   item: QuoteSchema,
 *   fails: [],
 *   needs: [signedIn, mine],
 *   holds: { thing: "quote", as: "many", id: "id" },
 * });
 * ```
 */
export function pages<
  Input extends ObjectSchema,
  Item extends Schema,
  const Fails extends Failure[],
  const Needs extends Guard[],
>(
  definition: PagesDefinition<Input, Item, Fails, Needs>,
): Operation<"query", PagesInput<Input>, PagesOutput<Item>, Fails, Needs, true>;

export function pages({
  input,
  item,
  ...definition
}: Omit<RuntimeDefinition, "input" | "output"> & {
  input: ObjectSchema;
  item: Schema;
}): Operation {
  return createOperation("query", true, {
    ...definition,
    ...createPagesSchemas(input, item),
  });
}
