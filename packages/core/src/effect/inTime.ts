import { Effect } from "effect";
import type { EffectNext } from "src/effect/types/EffectNext";
import { parseSeconds } from "src/guards/parseSeconds";
import type { Seconds } from "src/guards/types/Seconds";
import type { Answered } from "src/server/types/Answered";
import type { Nothing } from "src/server/types/internal/Nothing";

/**
 * The server's half of `within`. When the time is over, the work is stopped, and the client hears `tookTooLong` as soon as everything is closed that the work had open.
 *
 * @example
 * ```ts
 * const guards: EffectGuards<Api> = { within: inTime };
 * ```
 */
export const inTime = (
  { options }: { options: Seconds },
  next: EffectNext<Nothing>,
): Effect.Effect<Answered, { status: "tookTooLong" }> => {
  const long = parseSeconds(options);

  if (long === null) {
    return Effect.die(new Error(`Accord: "${options}" is no time.`));
  }

  return Effect.timeoutOrElse(next({}), {
    duration: long,
    orElse: () => Effect.fail({ status: "tookTooLong" }),
  });
};
