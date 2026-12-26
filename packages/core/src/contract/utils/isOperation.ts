import type { Operation } from "src/contract/types/Operation";
import { isFields } from "src/contract/utils/isFields";

/** A folder may have an operation named `kind` or `needs` as well. Only in an operation they are a text and a list. */
export const isOperation = (one: unknown): one is Operation =>
  isFields(one) &&
  typeof one["kind"] === "string" &&
  Array.isArray(one["needs"]);
