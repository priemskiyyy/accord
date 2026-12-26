import { createStopped } from "src/client/createStopped";
import { Refusal } from "src/tanstack/Refusal";

/** What the server has said, taken out of the error that TanStack Query has kept. */
export const readRefusal = (
  error: unknown,
): Pick<Refusal, "said" | "isPassing"> | null => {
  if (error === null || error === undefined) {
    return null;
  }

  if (!(error instanceof Refusal)) {
    return { said: createStopped("broken").said, isPassing: true };
  }

  return error;
};
