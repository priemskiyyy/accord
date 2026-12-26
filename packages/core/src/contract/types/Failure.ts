import type { FailureStatus } from "src/contract/types/FailureStatus";
import type { ObjectSchema } from "src/contract/types/ObjectSchema";

/** One way an operation can end that is not `ok`: its name, its HTTP status, and the data that comes with it. */
export type Failure<
  Code extends string = string,
  Data extends ObjectSchema | null = ObjectSchema | null,
> = {
  code: Code;
  status: FailureStatus;
  data: Data;
};
