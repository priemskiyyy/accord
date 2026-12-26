import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";
import type { Operation } from "src/contract/types/Operation";
import type { Schema } from "src/contract/types/Schema";
import { listFailures } from "src/contract/utils/listFailures";
import { readWith } from "src/contract/zod/readWith";
import { describeFields } from "src/testing/mock/describeFields";

const demand = (schema: Schema, value: unknown, what: string) => {
  const read = readWith(schema, value);

  if (!read.isRead) {
    throw new Error(
      `Accord: this is no ${what}: ${describeFields(read.fields)}.`,
    );
  }
};

/** Looks at what an operation is told to say. The types refuse what it cannot say, and this does for whoever got around them. */
export const readSaid = (
  path: string,
  operation: Operation,
  said: RuntimeSaid,
) => {
  if (said.status === "stopped") {
    return said;
  }

  if (said.status === "ok") {
    demand(operation.output, said["value"], `answer of "${path}"`);

    return said;
  }

  const failures = listFailures(operation);
  const failure = failures.find(({ code }) => code === said.status);

  if (failure === undefined) {
    const all = ["ok", ...failures.map(({ code }) => code), "stopped"];

    throw new Error(
      `Accord: "${path}" cannot say "${said.status}". It says: ${all.join(", ")}.`,
    );
  }

  if (failure.data !== null) {
    demand(failure.data, said, `"${said.status}" of "${path}"`);
  }

  return said;
};
