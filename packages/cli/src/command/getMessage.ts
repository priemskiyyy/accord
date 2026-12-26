import { inspect } from "node:util";

/** What an error says, with what lies behind it. A contract file may import a hundred others, and one of them broke. */
export const getMessage = (error: unknown) => {
  if (!(error instanceof Error)) {
    return inspect(error);
  }

  if (error.cause === undefined) {
    return error.message;
  }

  return `${error.message}\n\n${inspect(error.cause)}`;
};
