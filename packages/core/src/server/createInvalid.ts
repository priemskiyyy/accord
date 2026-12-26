import type { Answer } from "src/contract/types/Answer";
import type { Fields } from "src/contract/types/Fields";

/** The answer to an input that does not fit. */
export const createInvalid = (fields: Fields): Answer => ({
  http: 422,
  body: { status: "invalid", fields },
});
