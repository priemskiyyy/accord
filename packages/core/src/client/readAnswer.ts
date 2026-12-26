import { createStopped } from "src/client/createStopped";
import type { Heard } from "src/client/types/internal/Heard";
import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";
import type { Operation } from "src/contract/types/Operation";
import { isFields } from "src/contract/utils/isFields";
import { listFailures } from "src/contract/utils/listFailures";
import { readWith } from "src/contract/zod/readWith";

const readFields = (fields: unknown) => {
  if (!isFields(fields)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(fields).flatMap(([name, problem]) => {
      if (typeof problem !== "string") {
        return [];
      }

      return [[name, problem]];
    }),
  );
};

/** The server has said no, and so nothing has changed. */
const refuse = (said: RuntimeSaid): Heard => ({
  said,
  ending: { kind: "refused" },
});

/** There is an answer, and it does not say whether the work was done. */
const lose = (said: RuntimeSaid): Heard => ({ said, ending: { kind: "lost" } });

/** Holds an answer against the contract of this app, which may be older than the one of the server. */
export const readAnswer = (
  operation: Operation,
  body: { status: string; [more: string]: unknown },
): Heard => {
  if (body.status === "ok") {
    const read = readWith(operation.output, body["value"]);

    if (!read.isRead) {
      return createStopped("unknown", "answer");
    }

    return {
      said: { status: "ok", value: read.value },
      ending: { kind: "saved", value: read.value },
    };
  }

  if (body.status === "broken") {
    return createStopped("broken", body["code"]);
  }

  if (body.status === "invalid") {
    return refuse({ status: "invalid", fields: readFields(body["fields"]) });
  }

  if (body.status === "stopped" || body.status === "unknown") {
    return refuse(createStopped("unknown", body["why"]).said);
  }

  const known = listFailures(operation).find(
    ({ code }) => code === body.status,
  );

  if (known === undefined) {
    return refuse(createStopped("unknown", body.status).said);
  }

  // From 500 on it is a trouble of the server, and it may have come after the work was done.
  const end = known.status >= 500 ? lose : refuse;

  if (known.data === null) {
    return end({ status: known.code });
  }

  const read = readWith(known.data, body);

  if (!read.isRead || !isFields(read.value)) {
    return end(createStopped("unknown", known.code).said);
  }

  return end({ ...read.value, status: known.code });
};
