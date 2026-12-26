import { Context, Effect, Exit } from "effect";
import type { EffectServe } from "src/effect/types/EffectServe";
import type { Serve } from "src/server/types/Serve";

/**
 * The same server for whoever knows nothing of Effect, such as `hono`. When the client goes away, the work is stopped.
 *
 * @example
 * ```ts
 * app.route("/api", hono(toPromise(server)));
 * ```
 */
export function toPromise(server: EffectServe): Serve;

/** With everything that the guards and the work need. `Effect.context()` has it, inside of your layers. */
export function toPromise<Needed>(
  server: EffectServe<Needed>,
  context: Context.Context<Needed>,
): Serve;

export function toPromise(
  server: EffectServe<unknown>,
  context = Context.makeUnsafe<unknown>(new Map()),
): Serve {
  return async (path, asked) => {
    const exit = await Effect.runPromiseExitWith(context)(
      server(path, asked),
      asked.signal === undefined ? {} : { signal: asked.signal },
    );

    if (Exit.isSuccess(exit)) {
      return exit.value;
    }

    // The server never fails, so somebody has stopped it. A client that went away does not hear this.
    return { http: 500, body: { status: "broken", code: "stopped" } };
  };
}
