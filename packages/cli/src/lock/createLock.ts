import type { Operation, Schema } from "@priemskiyyy/accord";
import { isSafeTwice, toShape } from "@priemskiyyy/accord/tools";
import type { Lock } from "src/lock/types/Lock";
import type { Locked } from "src/lock/types/Locked";
import type { Sides } from "src/lock/types/Sides";

const toSides = (schema: Schema, name: string): Sides => {
  const read = toShape(schema, name);
  const sent = toShape(schema, name, "sent");

  if (JSON.stringify(read) === JSON.stringify(sent)) {
    return { read, sent: null };
  }

  return { read, sent };
};

const toData = (data: Schema | null, name: string) => {
  if (data === null) {
    return null;
  }

  return toSides(data, name);
};

const createLocked = (path: string, operation: Operation): Locked => {
  const { kind, input, output, fails, needs } = operation;

  return {
    kind,
    input: toSides(input, `the input of ${path}`),
    output: toSides(output, `the answer of ${path}`),
    fails: Object.fromEntries(
      [...fails, ...needs.flatMap((guard) => guard.fails)].map(
        ({ code, data }) => [
          code,
          toData(data, `the failure ${code} of ${path}`),
        ],
      ),
    ),
    sends: Object.fromEntries(
      needs.flatMap(({ name, sends }) => {
        if (sends === null) {
          return [];
        }

        return [[name, toShape(sends, `what ${name} of ${path} sends`)]];
      }),
    ),
    isSafeTwice: isSafeTwice(operation),
  };
};

/** Writes down what an app knows that was built from this contract. */
export const createLock = (operations: [string, Operation][]): Lock => ({
  format: 1,
  operations: Object.fromEntries(
    operations.map(([path, one]) => [path, createLocked(path, one)]),
  ),
});
