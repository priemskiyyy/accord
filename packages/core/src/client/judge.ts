import { createStopped } from "src/client/createStopped";
import { readAnswer } from "src/client/readAnswer";
import type { Arrived } from "src/client/types/internal/Arrived";
import type { Heard } from "src/client/types/internal/Heard";
import type { Operation } from "src/contract/types/Operation";

/** What a try has brought, and whether the next one may bring something else. */
export const judge = (
  operation: Operation,
  arrived: Arrived,
): Heard & { isPassing: boolean } => {
  if (arrived.kind === "silence") {
    return { ...createStopped("offline"), isPassing: true };
  }

  const { http, body } = arrived;

  if (body === null) {
    return {
      ...createStopped("broken"),
      // Whatever stands before a server says this while the server is down or has too much to do.
      isPassing: http >= 500 || http === 429 || http === 408,
    };
  }

  const heard = readAnswer(operation, body);

  if (heard.said.status === "underWay") {
    // The first one is still at work, and may be saved in a moment.
    return { said: heard.said, ending: { kind: "lost" }, isPassing: true };
  }

  return { ...heard, isPassing: false };
};
