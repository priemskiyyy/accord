import { nameTransform } from "src/contract/zod/nameTransform";
import { note } from "src/contract/zod/note";
import { NOTES } from "src/contract/zod/NOTES";
import { toText } from "src/contract/zod/toText";
import { toTexts } from "src/contract/zod/toTexts";
import type { Json } from "src/contract/zod/types/Json";
import { writeJson } from "src/contract/zod/writeJson";
import { z } from "zod";

type Schema = z.core.$ZodType;

const isCoerced = ({ _zod: { def } }: Schema) =>
  "coerce" in def && def.coerce === true;

const nameOut = (out: Schema) => {
  if (out instanceof z.core.$ZodTransform) {
    return nameTransform(out._zod.def.transform);
  }

  return [
    `refused by what comes then, ${JSON.stringify(writeJson(out, "read"))}`,
  ];
};

/** Zod calls a field needed that has a `catch`, and fills it in all the same. */
const listNeeded = (schema: z.core.$ZodObject, json: Json) => {
  const { required = [], properties = {} } = json;

  return required.filter((name) => {
    const field = properties[name];

    const isOpen =
      typeof field === "object" && toTexts(field[NOTES.checks]).length === 0;

    return !isOpen || schema._zod.def.shape[name]?._zod.optin !== "optional";
  });
};

/** What JSON Schema leaves out where something is read. It shows the first form of a value, and Zod may do more with it. */
export const noteRead = (schema: Schema, json: Json): Json => {
  if (schema instanceof z.core.$ZodCatch) {
    // It takes everything, and nothing at all.
    return {};
  }

  if (schema instanceof z.core.$ZodObject) {
    return { ...json, required: listNeeded(schema, json) };
  }

  if (isCoerced(schema)) {
    return note({}, [`changed by coerce to ${JSON.stringify(json)}`]);
  }

  if (!(schema instanceof z.core.$ZodPipe)) {
    return json;
  }

  const { in: first, out } = schema._zod.def;

  if (first instanceof z.core.$ZodTransform) {
    const change = toText(first._zod.def.transform.toString());

    return note({}, [`changed by ${change} to ${JSON.stringify(json)}`]);
  }

  if (schema instanceof z.core.$ZodCodec) {
    return note(json, [
      ...nameTransform(schema._zod.def.transform),
      ...nameOut(out),
    ]);
  }

  return note(json, nameOut(out));
};
