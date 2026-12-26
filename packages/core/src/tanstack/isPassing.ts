import type { Operation } from "src/contract/types/Operation";
import { listFailures } from "src/contract/utils/listFailures";

const isOfMoment = (http: number) => http === 429 || http >= 500;

/** Whether an answer is only about this moment: there was none, the server is in trouble, or it was asked too often. */
export const isPassing = (operation: Operation, status: string) => {
  if (status === "stopped") {
    return true;
  }

  const known = listFailures(operation).find(({ code }) => code === status);

  return known !== undefined && isOfMoment(known.status);
};
