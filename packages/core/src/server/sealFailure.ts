import type { Failure } from "src/contract/types/Failure";
import { readWith } from "src/contract/zod/readWith";
import type { Sealed } from "src/server/types/internal/Sealed";

const readStatus = (said: unknown) => {
  if (typeof said !== "object" || said === null || !("status" in said)) {
    return undefined;
  }

  return said.status;
};

/** Holds a refusal against the contract, or gives `null` when it is none of these. */
export const sealFailure = (fails: Failure[], said: unknown): Sealed | null => {
  const status = readStatus(said);
  const failure = fails.find(({ code }) => code === status);

  if (failure === undefined) {
    return null;
  }

  const { code, status: http, data } = failure;

  if (data === null) {
    return { isSealed: true, answer: { http, body: { status: code } } };
  }

  const read = readWith(data, said);

  if (!read.isRead) {
    return { isSealed: false, error: read.error };
  }

  return {
    isSealed: true,
    answer: { http, body: { status: code, ...read.value } },
  };
};
