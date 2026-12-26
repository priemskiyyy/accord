import type { Operation } from "src/contract/types/Operation";

/** An operation together with its name. Each generated hook brings its own, so an app loads only what it uses. */
export type Ref<O extends Operation = Operation> = {
  path: string;
  operation: O;
};
