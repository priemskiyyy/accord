import type { Shape } from "@priemskiyyy/accord/tools";
import type { Lock } from "src/lock/types/Lock";
import { z } from "zod";

const bound = z.strictObject({ at: z.number(), isIn: z.boolean() }).nullable();

const most = z.number().nullable();

/** Reads what lies in a repository, where somebody may have merged it by hand. */
const shape: z.ZodType<Shape> = z.lazy(() =>
  z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("anything") }),
    z.strictObject({ kind: z.literal("unclear"), text: z.string() }),
    z.strictObject({
      kind: z.literal("checked"),
      shape,
      checks: z.array(z.string()),
    }),
    z.strictObject({
      kind: z.literal("value"),
      value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
    }),
    z.strictObject({
      kind: z.literal("text"),
      least: z.number(),
      most,
      rules: z.array(z.string()),
    }),
    z.strictObject({
      kind: z.literal("number"),
      least: bound,
      most: bound,
      step: z.number().nullable(),
    }),
    z.strictObject({ kind: z.literal("boolean") }),
    z.strictObject({
      kind: z.literal("list"),
      item: shape,
      least: z.number(),
      most,
    }),
    z.strictObject({ kind: z.literal("tuple"), items: z.array(shape) }),
    z.strictObject({
      kind: z.literal("object"),
      fields: z.record(
        z.string(),
        z.strictObject({ shape, isNeeded: z.boolean() }),
      ),
      others: z.union([z.enum(["dropped", "refused"]), shape]),
    }),
    z.strictObject({ kind: z.literal("either"), shapes: z.array(shape) }),
  ]),
);

const sides = z.strictObject({ read: shape, sent: shape.nullable() });

export const lockSchema: z.ZodType<Lock> = z.strictObject({
  format: z.literal(1),
  operations: z.record(
    z.string(),
    z.strictObject({
      kind: z.enum(["query", "request"]),
      input: sides,
      output: sides,
      fails: z.record(z.string(), sides.nullable()),
      sends: z.record(z.string(), shape),
      isSafeTwice: z.boolean(),
    }),
  ),
});
