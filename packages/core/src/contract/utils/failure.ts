import type { Failure } from "src/contract/types/Failure";
import type { FailureStatus } from "src/contract/types/FailureStatus";
import type { CheckedCode } from "src/contract/types/internal/CheckedCode";
import type { CheckedData } from "src/contract/types/internal/CheckedData";
import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import { RESERVED_CODES } from "src/contract/utils/RESERVED_CODES";
import { loosen } from "src/contract/zod/loosen";

/**
 * One way an operation can end that is not `ok`. The client gets its name as `status`, and the data beside it.
 *
 * @example
 * ```ts
 * failure("folderNotFound", 404);
 * failure("folderLimit", 409, z.object({ most: z.number() }));
 * ```
 */
export function failure<const Code extends string>(
  code: Code & CheckedCode<Code>,
  status: FailureStatus,
): Failure<Code, null>;

export function failure<const Code extends string, Data extends ObjectSchema>(
  code: Code & CheckedCode<Code>,
  status: FailureStatus,
  data: Data & CheckedData<Data>,
): Failure<Code, Data>;

export function failure(
  code: string,
  status: FailureStatus,
  data: ObjectSchema | null = null,
): Failure {
  if (RESERVED_CODES.has(code)) {
    throw new Error(
      `Accord: "${code}" is an answer of every operation already. Choose another name for this failure.`,
    );
  }

  if (data !== null && Object.hasOwn(data.shape, "status")) {
    throw new Error(
      `Accord: "status" is the name of the failure "${code}" itself. Choose another name for this field.`,
    );
  }

  return { code, status, data: data === null ? null : loosen(data) };
}
