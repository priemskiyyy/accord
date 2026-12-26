import type { Schema } from "@priemskiyyy/accord";
import { isFields, toJsonSchema } from "@priemskiyyy/accord/tools";
import { toFields } from "src/generate/toFields";

const NAMED = "#/$defs/";

/** Puts another address wherever one schema points to another. */
const move = (json: unknown, address: (ref: string) => string): unknown => {
  if (Array.isArray(json)) {
    const items: unknown[] = json;

    return items.map((one) => move(one, address));
  }

  if (!isFields(json)) {
    return json;
  }

  return Object.fromEntries(
    Object.entries(json).map(([name, one]) => {
      if (name === "$ref" && typeof one === "string") {
        return [name, address(one)];
      }

      return [name, move(one, address)];
    }),
  );
};

/** Collects the schemas that have a name, as OpenAPI wants all of them in one place. */
export const createSchemas = () => {
  const named = new Map<string, unknown>();

  /** A schema of this operation, ready for the document. */
  const add = (schema: Schema, owner: string) => {
    const { $schema: _, $defs, ...root } = toJsonSchema(schema, owner);
    const inner = toFields($defs);

    const toName = (ref: string) => {
      if (ref === "#") {
        return owner;
      }

      const id = ref.slice(NAMED.length);

      // One that somebody has named is the same one everywhere. Zod numbers the others in each schema.
      if (!id.startsWith("__schema")) {
        return id;
      }

      return `${owner}.${id}`;
    };

    const toAddress = (ref: string) => `#/components/schemas/${toName(ref)}`;
    const own = toFields(move(root, toAddress));

    for (const [id, one] of Object.entries(inner)) {
      named.set(toName(`${NAMED}${id}`), move(one, toAddress));
    }

    if (JSON.stringify(own).includes(`"${toAddress("#")}"`)) {
      named.set(owner, own);
    }

    return own;
  };

  return { add, list: () => Object.fromEntries(named) };
};
