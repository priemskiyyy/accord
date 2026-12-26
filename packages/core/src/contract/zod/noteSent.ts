import { note } from "src/contract/zod/note";
import { toText } from "src/contract/zod/toText";
import type { Json } from "src/contract/zod/types/Json";
import { UNKNOWN } from "src/contract/zod/UNKNOWN";
import { z } from "zod";

/** What JSON Schema leaves out where something is sent. */
export const noteSent = (schema: z.core.$ZodType, json: Json): Json => {
  if (schema instanceof z.core.$ZodTransform) {
    const change = toText(schema._zod.def.transform.toString());

    if (change === toText(UNKNOWN.read.toString())) {
      return { type: "string", const: UNKNOWN.value };
    }

    return note(json, [`changed by ${change}`]);
  }

  if (
    schema instanceof z.core.$ZodObject &&
    schema._zod.def.catchall === undefined
  ) {
    // Zod says that no other field comes out. That is so for every object, and an app that reads it has never heard of others.
    const { additionalProperties: _, ...rest } = json;

    return rest;
  }

  return json;
};
