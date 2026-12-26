import type { Answer } from "src/contract/types/Answer";
import type { Kept } from "src/server/types/Kept";

const isAnswer = (value: unknown): value is Answer =>
  typeof value === "object" &&
  value !== null &&
  "http" in value &&
  "body" in value;

const parseAnswer = (text: string) => {
  const value: unknown = JSON.parse(text);

  if (!isAnswer(value)) {
    throw new Error("Accord: this answer was not written by Accord.");
  }

  return value;
};

/**
 * For whoever writes a store: what a kept row means for a request with this input. `answer` is the JSON of the answer.
 *
 * Without a row, or without an answer in it, somebody else has begun or it was forgotten a moment ago. Then the client tries again.
 */
export const readKept = (
  row: { [column: string]: unknown } | undefined,
  input: string,
): Kept => {
  if (row === undefined || typeof row["answer"] !== "string") {
    return { status: "underWay" };
  }

  if (row["input"] !== input) {
    return { status: "keyReused" };
  }

  return { status: "again", answer: parseAnswer(row["answer"]) };
};
