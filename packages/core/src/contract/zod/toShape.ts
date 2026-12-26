import { CIRCLE } from "src/contract/shape/CIRCLE";
import type { Bound } from "src/contract/shape/types/Bound";
import type { Shape } from "src/contract/shape/types/Shape";
import type { Schema } from "src/contract/types/Schema";
import { CannotTravel } from "src/contract/zod/CannotTravel";
import { NOTES } from "src/contract/zod/NOTES";
import { toTexts } from "src/contract/zod/toTexts";
import type { Side } from "src/contract/zod/types/Side";
import { writeJson } from "src/contract/zod/writeJson";
import type { z } from "zod";

type Json = z.core.JSONSchema.JSONSchema;

/** Reads what lies inside of a schema, and knows in which named ones it is already. */
type Read = (json: Json | boolean) => Shape;

/** Zod says so for a whole number, and no one means it. */
const isEnd = (value: number) => Math.abs(value) === Number.MAX_SAFE_INTEGER;

const readBound = (
  bound: number | undefined,
  outer: number | boolean | undefined,
): Bound | null => {
  if (typeof outer === "number") {
    return { at: outer, isIn: false };
  }

  if (bound === undefined || isEnd(bound)) {
    return null;
  }

  return { at: bound, isIn: true };
};

const readText = ({
  minLength = 0,
  maxLength,
  pattern,
  format,
  allOf = [],
  [NOTES.flags]: flags,
}: Json): Shape => {
  const all = toTexts(flags);

  const patterns = [pattern, ...allOf.map((one) => one.pattern)]
    .flatMap((one) => one ?? [])
    .map((one, at) => {
      if (!all[at]) {
        return one;
      }

      return `/${one}/${all[at]}`;
    })
    .sort();

  return {
    kind: "text",
    least: minLength,
    most: maxLength ?? null,
    rules: readRules(patterns, format),
  };
};

/** The formats that Zod looks at with a function. For any other one there is a pattern, and the format only says its name. */
const WITHOUT_PATTERN = new Set(["uri", "jwt"]);

const readRules = (patterns: string[], format: string | undefined) => {
  if (format === undefined) {
    return patterns;
  }

  if (patterns.length === 0 || WITHOUT_PATTERN.has(format)) {
    return [...patterns, `format:${format}`];
  }

  return patterns;
};

const readStep = ({ type, multipleOf }: Json) => {
  if (type !== "integer") {
    return multipleOf ?? null;
  }

  return Math.max(1, multipleOf ?? 1);
};

/** The names of a record, when only a few are allowed. */
const listNames = (names: Shape) => {
  const all = names.kind === "either" ? names.shapes : [names];

  return all.flatMap((one) => {
    if (one.kind !== "value") {
      return [];
    }

    return [`${one.value}`];
  });
};

const isAnyText = (names: Shape) =>
  names.kind === "text" &&
  names.least === 0 &&
  names.most === null &&
  names.rules.length === 0;

const readRecord = (json: Json, names: Json, read: Read): Shape => {
  const { required = [], additionalProperties = true } = json;
  const allowed = read(names);
  const known = listNames(allowed);

  if (known.length > 0) {
    // A record whose names are known is an object with these fields.
    return {
      kind: "object",
      fields: Object.fromEntries(
        known.map((name) => [
          name,
          {
            shape: read(additionalProperties),
            isNeeded: required.includes(name),
          },
        ]),
      ),
      others: "refused",
    };
  }

  const record: Shape = {
    kind: "object",
    fields: {},
    others: read(additionalProperties),
  };

  if (isAnyText(allowed)) {
    return record;
  }

  return withChecks(record, [`refused by names ${JSON.stringify(allowed)}`]);
};

const readObject = (json: Json, read: Read): Shape => {
  const { properties = {}, required = [], propertyNames } = json;

  if (typeof propertyNames === "object") {
    return readRecord(json, propertyNames, read);
  }

  return {
    kind: "object",
    fields: Object.fromEntries(
      Object.entries(properties).map(([name, one]) => [
        name,
        { shape: read(one), isNeeded: required.includes(name) },
      ]),
    ),
    others: readOthers(json.additionalProperties, read),
  };
};

const readOthers = (more: Json | boolean | undefined, read: Read) => {
  if (more === undefined) {
    return "dropped";
  }

  if (more === false) {
    return "refused";
  }

  return read(more);
};

const readList = (json: Json, read: Read): Shape => {
  const { items, prefixItems, minItems = 0, maxItems } = json;

  if (prefixItems === undefined) {
    return {
      kind: "list",
      item: read(Array.isArray(items) || items === undefined ? true : items),
      least: minItems,
      most: maxItems ?? null,
    };
  }

  if (minItems === prefixItems.length && items === false) {
    return { kind: "tuple", items: prefixItems.map(read) };
  }

  return { kind: "unclear", text: JSON.stringify(json) };
};

const withChecks = (shape: Shape, checks: string[]): Shape => {
  if (checks.length === 0) {
    return shape;
  }

  if (shape.kind === "checked") {
    return { ...shape, checks: [...shape.checks, ...checks] };
  }

  return { kind: "checked", shape, checks };
};

const either = (shapes: Shape[]): Shape => {
  const all = shapes.flatMap((shape) => {
    if (shape.kind === "either") {
      return shape.shapes;
    }

    return [shape];
  });

  const [first] = all;

  if (first !== undefined && all.length === 1) {
    return first;
  }

  return { kind: "either", shapes: all };
};

const readNumber = (json: Json): Shape => ({
  kind: "number",
  least: readBound(json.minimum, json.exclusiveMinimum),
  most: readBound(json.maximum, json.exclusiveMaximum),
  step: readStep(json),
});

const READERS: {
  [Type in z.core.JSONSchema.SchemaType]: (json: Json, read: Read) => Shape;
} = {
  string: readText,
  number: readNumber,
  integer: readNumber,
  boolean: () => ({ kind: "boolean" }),
  null: () => ({ kind: "value", value: null }),
  array: readList,
  object: readObject,
};

/** `z.never()` is everything that is not anything. */
const isNever = ({ not }: Json) =>
  typeof not === "object" && Object.keys(not).length === 0;

/** What a schema says beside its checks. */
const readPlain = (json: Json | boolean, read: Read): Shape => {
  if (json === true) {
    return { kind: "anything" };
  }

  if (json === false || isNever(json)) {
    return { kind: "either", shapes: [] };
  }

  const { type } = json;

  if (Array.isArray(type)) {
    return either(type.map((one) => read({ ...json, type: one })));
  }

  const several = json.anyOf ?? json.oneOf;

  if (several !== undefined) {
    return either(several.map(read));
  }

  if (json.enum !== undefined) {
    return either(json.enum.map((value) => ({ kind: "value", value })));
  }

  if (json.const !== undefined) {
    return { kind: "value", value: json.const };
  }

  if (type === undefined && json.allOf !== undefined) {
    return { kind: "unclear", text: JSON.stringify(json) };
  }

  if (type === undefined) {
    return { kind: "anything" };
  }

  return READERS[type](json, read);
};

const readOne = (json: Json | boolean, read: Read) => {
  const shape = readPlain(json, read);

  if (typeof json === "boolean") {
    return shape;
  }

  return withChecks(shape, toTexts(json[NOTES.checks]));
};

const readJson = (schema: Schema, what: string, side: Side) => {
  try {
    return writeJson(schema, side);
  } catch (error) {
    throw new CannotTravel(what, error);
  }
};

/** All that holds itself somewhere below. */
const nameCircles = (root: Json) => {
  const { $defs = null } = root;

  if (JSON.stringify(root).includes('"$ref":"#"')) {
    return [`${CIRCLE}: ${JSON.stringify(root)}`];
  }

  if ($defs === null) {
    return [];
  }

  return [`${CIRCLE}: ${JSON.stringify($defs)}`];
};

/** What one side of a schema allows, in our own words. */
export const toShape = (schema: Schema, what: string, side: Side = "read") => {
  const { $schema: _, ...root } = readJson(schema, what, side);

  const createRead =
    (inside: string[]): Read =>
    (json) => {
      if (typeof json === "boolean" || json.$ref === undefined) {
        return readOne(json, createRead(inside));
      }

      const { $ref, ...beside } = json;

      if (inside.includes($ref) || inside.length > 1) {
        // Ten kinds of things in each other have millions of ways through them. So each is read once, and the note at the top has all of them.
        return { kind: "unclear", text: $ref };
      }

      const named = root.$defs?.[$ref.replace("#/$defs/", "")];

      return createRead([...inside, $ref])({ ...named, ...beside });
    };

  const shape = createRead(["#"])(root);

  // Nobody can go around in a circle. So the same text is the same thing, and any other text is something to look at.
  return withChecks(shape, nameCircles(root));
};
