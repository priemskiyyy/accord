import { Effect } from "effect";
import type { Tree } from "src/contract/types/Tree";
import { goOn } from "src/effect/goOn";
import { goOut } from "src/effect/goOut";
import { Stopped } from "src/effect/Stopped";
import { toHalf } from "src/effect/toHalf";
import { toHandler } from "src/effect/toHandler";
import type { EffectServe } from "src/effect/types/EffectServe";
import type { EffectServeOptions } from "src/effect/types/EffectServeOptions";
import type { Place } from "src/effect/types/internal/Place";
import type { RuntimeEffectHalf } from "src/effect/types/internal/RuntimeEffectHalf";
import type { RuntimeEffectHandler } from "src/effect/types/internal/RuntimeEffectHandler";
import { createServer } from "src/server/createServer";
import { reportToConsole } from "src/server/reportToConsole";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";
import type { RuntimeHandler } from "src/server/types/internal/RuntimeHandler";
import type { RuntimeWork } from "src/server/types/internal/RuntimeWork";
import type { Report } from "src/server/types/Report";
import type { Saved } from "src/server/types/Saved";

const toHandlers = (
  work: RuntimeWork<RuntimeEffectHandler>,
): RuntimeWork<RuntimeHandler<Place>> =>
  Object.fromEntries(
    Object.entries(work).map(([name, one]) => [
      name,
      typeof one === "function" ? toHandler(one) : toHandlers(one),
    ]),
  );

/**
 * A server for a contract whose guards and work are effects. Failures of the contract are failures here, and what a guard gives is in `given`.
 *
 * The guards and the answers are held against the contract by the same code as in `/server`.
 *
 * @example
 * ```ts
 * const guards: EffectGuards<Api, Folders> = { ... };
 * const work: EffectWork<Api, Folders> = { ... };
 *
 * const server = serve(api, { guards, work });
 *
 * app.route("/api", hono(toPromise(server, context)));
 * ```
 */
export function serve<T extends Tree, Needed = never>(
  api: T,
  options: EffectServeOptions<T, Needed>,
): EffectServe<Needed>;

export function serve(
  api: Tree,
  {
    guards,
    work,
    report = reportToConsole,
    changed = () => Effect.void,
  }: {
    guards: { [name: string]: RuntimeEffectHalf };
    work: RuntimeWork<RuntimeEffectHandler>;
    report?: Report;
    changed?: (
      saved: Omit<Saved<Tree>, "given"> & { given: RuntimeGives },
    ) => Effect.Effect<void, never, unknown>;
  },
): EffectServe<unknown> {
  const server = createServer<Place>(api, {
    guards: Object.fromEntries(
      Object.entries(guards).map(([name, half]) => [name, toHalf(name, half)]),
    ),
    work: toHandlers(work),
    report: (error, place) => {
      if (error instanceof Stopped) {
        return "stopped";
      }

      return report(error, place);
    },
    // It is saved, so the others hear of it, also when whoever asked has gone away.
    changed: (saved, { context }) =>
      goOn({ context, signal: new AbortController().signal }, changed(saved)),
  });

  return (path, asked) => goOut((place) => server(path, asked, place));
}
