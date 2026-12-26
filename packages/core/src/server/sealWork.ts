import type { Operation } from "src/contract/types/Operation";
import { isFields } from "src/contract/utils/isFields";
import { Failed } from "src/server/Failed";
import { sealAnswer } from "src/server/sealAnswer";
import { sealFailure } from "src/server/sealFailure";
import type { Sealed } from "src/server/types/internal/Sealed";
import { Worked } from "src/server/Worked";

/** The fields beside a refusal that belong to the good answer. There are some when a row has a column `status`, and none in a refusal. */
const findAnswered = (
  operation: Operation,
  said: unknown,
  body: { [name: string]: unknown },
) => {
  const answer = sealAnswer(operation, said);

  if (!answer.isSealed || !isFields(answer.answer.body["value"])) {
    return [];
  }

  return Object.keys(answer.answer.body["value"]).filter(
    (name) => !Object.hasOwn(body, name),
  );
};

/** Holds what the work gave against the contract. It is a refusal or a good answer, and never something that could be both. */
export const sealWork = (
  path: string,
  operation: Operation,
  said: unknown,
): Sealed => {
  if (said instanceof Failed) {
    return (
      sealFailure(operation.fails, said.cause) ?? {
        isSealed: false,
        error: new Error(
          `Accord: the work of "${path}" failed with something that the contract does not know.`,
          { cause: said.cause },
        ),
      }
    );
  }

  if (said instanceof Worked) {
    return sealAnswer(operation, said.value);
  }

  const refusal = sealFailure(operation.fails, said);

  if (refusal === null) {
    return sealAnswer(operation, said);
  }

  if (!refusal.isSealed) {
    return refusal;
  }

  const { body } = refusal.answer;
  const names = findAnswered(operation, said, body);

  if (names.length === 0) {
    return refusal;
  }

  return {
    isSealed: false,
    error: new Error(
      `Accord: the work of "${path}" answered with ${names.map((name) => `\`${name}\``).join(", ")} and the status "${body.status}". That is a good answer and a refusal at once. Take \`status\` out of the row, or answer with the refusal alone.`,
    ),
  };
};
