import type { InputOfSchema } from "src/contract/types/InputOfSchema";
import type { Flat } from "src/contract/types/internal/Flat";
import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";
import type { Schema } from "src/contract/types/Schema";

/** The input of a long list, with the place where the next part begins. The cursor belongs to the server, and nobody else reads it. */
export type PagesInput<Input extends ObjectSchema> = Schema<
  And<OutputOfSchema<Input>, { cursor: string | null }>,
  And<InputOfSchema<Input>, { cursor?: string | null | undefined }>
>;

/** Zod gives an object without fields as `Record<string, never>`, and there `cursor` would be `never` as well. */
type And<Fields, More> = [Fields] extends [Record<string, never>]
  ? More
  : Flat<Fields & More>;
