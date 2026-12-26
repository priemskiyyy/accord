import { z } from "zod";

const WORDS = new Set(["id", "title", "description", "examples", "deprecated"]);

/** What somebody has written beside a schema by hand, without the words for people. Without its name as well, so each schema stands where it is used. */
export class Unnamed extends z.core.$ZodRegistry<Record<string, unknown>> {
  override get(schema: z.core.$ZodType) {
    return Object.fromEntries(
      Object.entries(z.globalRegistry.get(schema) ?? {}).filter(
        ([name]) => !WORDS.has(name),
      ),
    );
  }
}
