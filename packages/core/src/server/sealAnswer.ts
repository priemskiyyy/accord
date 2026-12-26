import type { Operation } from "src/contract/types/Operation";
import { readWith } from "src/contract/zod/readWith";
import type { Sealed } from "src/server/types/internal/Sealed";

/** Holds a good answer against the contract. Whatever is not in it is dropped. */
export const sealAnswer = (
  { output }: Pick<Operation, "output">,
  said: unknown,
): Sealed => {
  const read = readWith(output, said);

  if (!read.isRead) {
    return { isSealed: false, error: read.error };
  }

  return {
    isSealed: true,
    answer: { http: 200, body: { status: "ok", value: read.value } },
  };
};
