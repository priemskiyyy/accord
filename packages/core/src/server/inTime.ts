import type { Duration } from "@priemskiyyy/noon";
import { demandDuration } from "src/guards/demandDuration";
import type { Answered } from "src/server/types/Answered";
import type { Nothing } from "src/server/types/internal/Nothing";
import type { Next } from "src/server/types/Next";
import { withPatience } from "src/server/withPatience";

/**
 * The server's half of `within`. The client hears `tookTooLong` when the time is over. The work is not stopped by that, and what it answers later is thrown away.
 *
 * @example
 * ```ts
 * const guards: Guards<Api> = { within: inTime };
 * ```
 */
export const inTime = async (
  { options }: { options: Duration },
  next: Next<Nothing>,
): Promise<Answered | { status: "tookTooLong" }> => {
  const long = demandDuration(options, "time");
  const answer = await withPatience(next({}), long);

  return answer ?? { status: "tookTooLong" };
};
