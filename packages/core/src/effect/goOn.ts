import { Cause, Effect, Exit } from "effect";
import { Stopped } from "src/effect/Stopped";
import type { Place } from "src/effect/types/internal/Place";

/** Goes on with an effect behind a promise, with everything that the fiber before it had. */
export const goOn = async <Value>(
  { context, signal }: Place,
  work: Effect.Effect<Value, never, unknown>,
) => {
  const exit = await Effect.runPromiseExitWith(context)(work, { signal });

  if (Exit.isSuccess(exit)) {
    return exit.value;
  }

  if (signal.aborted && Cause.hasInterruptsOnly(exit.cause)) {
    throw new Stopped();
  }

  throw Cause.squash(exit.cause);
};
