import type { Failure } from "src/contract/types/Failure";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";

/**
 * What somebody hears of a failure.
 *
 * @example
 * ```ts
 * const full = failure("folderLimit", 409, z.object({ most: z.number() }));
 *
 * type Full = FailOf<typeof full>;
 * // { status: "folderLimit"; most: number }
 * ```
 */
export type FailOf<One> =
  One extends Failure<infer Code, infer Data>
    ? Data extends null
      ? { status: Code }
      : { status: Code } & OutputOfSchema<Data>
    : never;
