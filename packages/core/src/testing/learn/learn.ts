import type { Operation } from "src/contract/types/Operation";
import type { Schema } from "src/contract/types/Schema";
import type { Tree } from "src/contract/types/Tree";
import { list } from "src/contract/utils/list";
import { findFields } from "src/contract/zod/findFields";
import { findItem } from "src/contract/zod/findItem";
import type { Knowledge } from "src/testing/learn/Knowledge";
import type { Learned } from "src/testing/learn/Learned";

const findOne = ({ output, holds }: Operation) => {
  if (holds?.as === "many") {
    return findItem(output);
  }

  return output;
};

/**
 * Finds out what every operation is about.
 *
 * `holds` says it. Where it is missing, the schema does: an operation that answers with the schema of a folder answers with a folder, and an input with the schema of its id means one.
 */
export const learn = (api: Tree) => {
  const operations = list(api);

  const kinds = operations.flatMap(([, operation]) => {
    const { holds } = operation;
    const schema = findOne(operation);

    if (holds === null || schema === null) {
      return [];
    }

    return [
      {
        name: holds.thing,
        id: holds.id,
        as: holds.as,
        version: holds.version ?? null,
        schema,
        idSchema: findFields(schema).find(({ name }) => name === holds.id)
          ?.schema,
      },
    ];
  });

  const count = (schema: Schema) => findFields(schema).length;

  const findWhole = (kind: string, own: Schema) =>
    kinds
      .filter(({ name, as }) => name === kind && as !== "gone")
      .reduce((most, { schema }) => {
        if (count(schema) > count(most)) {
          return schema;
        }

        return most;
      }, own);

  const findVersion = (kind: string) =>
    kinds.find(({ name, version }) => name === kind && version !== null)
      ?.version ?? null;

  /** What an operation answers with, by the schema alone. */
  const findKind = (schema: Schema | null) =>
    kinds.find((kind) => kind.as !== "gone" && kind.schema === schema);

  const findHeld = (operation: Operation): Knowledge["held"] => {
    const { holds, output } = operation;
    const one = findKind(output);
    const kind = one ?? findKind(findItem(output));
    const schema = findOne(operation);

    if (holds !== null && schema !== null) {
      return {
        kind: holds.thing,
        as: holds.as,
        id: holds.id,
        version: findVersion(holds.thing),
        schema,
        whole: findWhole(holds.thing, schema),
      };
    }

    if (kind === undefined) {
      return null;
    }

    return {
      kind: kind.name,
      as: one === undefined ? "many" : "one",
      id: kind.id,
      version: findVersion(kind.name),
      schema: kind.schema,
      whole: findWhole(kind.name, kind.schema),
    };
  };

  /** The things that a schema is the id of. */
  const findMeant = (schema: unknown) =>
    kinds.find(({ idSchema }) => idSchema !== undefined && idSchema === schema)
      ?.name;

  const know = (operation: Operation): Knowledge => {
    const held = findHeld(operation);
    const fields = findFields(operation.input);

    const links = fields.flatMap(({ name, schema }) => {
      const kind = findMeant(schema);

      if (kind === undefined) {
        return [];
      }

      return [{ field: name, kind }];
    });

    if (held === null || held.as === "many") {
      return { held, own: null, links };
    }

    const own =
      links.find(({ kind }) => kind === held.kind)?.field ??
      fields.find(
        ({ name }) =>
          name === held.id && !links.some(({ field }) => field === name),
      )?.name ??
      null;

    return { held, own, links: links.filter(({ field }) => field !== own) };
  };

  return operations.map(([path, operation]): Learned => ({
    path,
    operation,
    knowledge: know(operation),
  }));
};
