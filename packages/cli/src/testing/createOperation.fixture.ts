import type { Operation } from "@priemskiyyy/accord";
import { z } from "zod";

/** An operation of any schemas. `query` and `request` would hold their types against the rules, and a test makes them up. */
export const createOperation = (parts: Partial<Operation>): Operation => ({
  kind: "query",
  input: z.object({}),
  output: z.object({}),
  fails: [],
  needs: [],
  from: [],
  holds: null,
  twice: null,
  isPaged: false,
  soon: null,
  ...parts,
});
