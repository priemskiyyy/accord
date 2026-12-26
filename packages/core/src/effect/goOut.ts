import { Effect } from "effect";
import type { Place } from "src/effect/types/internal/Place";

/**
 * Waits for a promise, and hands everything to it that this fiber has.
 *
 * Whoever interrupts it stops what is behind the promise, and waits until that is over. So nothing goes on in a transaction that is closed, and what the work has opened is closed again.
 */
export function goOut<Value>(
  ask: (place: Place) => Promise<Value>,
): Effect.Effect<Value>;

export function goOut(ask: (place: Place) => Promise<unknown>) {
  // It takes whatever is there. What the guards and the work need is in the type of `serve`.
  return Effect.flatMap(Effect.context<unknown>(), (context) =>
    Effect.callback<unknown>((resume) => {
      const stop = new AbortController();
      const asked = ask({ context, signal: stop.signal });

      asked.then(
        (value) => {
          resume(Effect.succeed(value));
        },
        (error: unknown) => {
          resume(Effect.die(error));
        },
      );

      return Effect.promise(() => {
        stop.abort();

        return Promise.allSettled([asked]);
      });
    }),
  );
}
