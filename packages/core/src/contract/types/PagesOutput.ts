import type { InputOfSchema } from "src/contract/types/InputOfSchema";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";
import type { Schema } from "src/contract/types/Schema";

/** One part of a long list, and where the next one begins. */
export type PagesOutput<Item extends Schema> = Schema<
  { items: OutputOfSchema<Item>[]; next: string | null },
  { items: InputOfSchema<Item>[]; next: string | null }
>;
