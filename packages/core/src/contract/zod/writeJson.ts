import { listFlags } from "src/contract/zod/listFlags";
import { nameChecks } from "src/contract/zod/nameChecks";
import { note } from "src/contract/zod/note";
import { noteRead } from "src/contract/zod/noteRead";
import { NOTES } from "src/contract/zod/NOTES";
import { noteSent } from "src/contract/zod/noteSent";
import type { Json } from "src/contract/zod/types/Json";
import type { Side } from "src/contract/zod/types/Side";
import { Unnamed } from "src/contract/zod/Unnamed";
import { z } from "zod";

type Way = {
  io: "input" | "output";
  noteMore: (schema: z.core.$ZodType, json: Json) => Json;
  unrepresentable: "throw" | "any";
};

const SIDES = {
  read: { io: "input", noteMore: noteRead, unrepresentable: "throw" },
  sent: { io: "output", noteMore: noteSent, unrepresentable: "any" },
} satisfies { [Each in Side]: Way };

const noteFlags = (schema: z.core.$ZodType, json: Json) => {
  const flags = listFlags(schema);

  if (flags.join("") === "") {
    return json;
  }

  return { ...json, [NOTES.flags]: flags };
};

/** One side of a schema as JSON Schema, with notes about all that has no word there. */
export const writeJson = (schema: z.core.$ZodType, side: Side): Json => {
  const { io, noteMore, unrepresentable } = SIDES[side];

  const { "~standard": _, ...json } = z.toJSONSchema(schema, {
    io,
    unrepresentable,
    metadata: new Unnamed(),
    override: ({ zodSchema, jsonSchema }) => {
      const own = note(jsonSchema, nameChecks(zodSchema, side));
      const next = { ...noteMore(zodSchema, noteFlags(zodSchema, own)) };

      for (const name of Object.keys(jsonSchema)) {
        Reflect.deleteProperty(jsonSchema, name);
      }

      Object.assign(jsonSchema, next);
    },
  });

  return json;
};
