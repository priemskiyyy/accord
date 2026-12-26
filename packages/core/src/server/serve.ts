import type { Tree } from "src/contract/types/Tree";
import { createServer } from "src/server/createServer";
import { reportToConsole } from "src/server/reportToConsole";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";
import type { RuntimeHalf } from "src/server/types/internal/RuntimeHalf";
import type { RuntimeHandler } from "src/server/types/internal/RuntimeHandler";
import type { RuntimeWork } from "src/server/types/internal/RuntimeWork";
import type { Report } from "src/server/types/Report";
import type { Saved } from "src/server/types/Saved";
import type { Serve } from "src/server/types/Serve";
import type { ServeOptions } from "src/server/types/ServeOptions";

/**
 * A server for a contract. `hono` puts it behind HTTP.
 *
 * Write the guards and the work as constants with a type of their own. TypeScript knows too little of the contract yet when they stand inside of the call.
 *
 * @example
 * ```ts
 * const guards: Guards<Api> = { ... };
 * const work: Work<Api> = { ... };
 *
 * const server = serve(api, { guards, work, report, changed });
 *
 * app.route("/api", hono(server));
 * ```
 */
export function serve<T extends Tree>(api: T, options: ServeOptions<T>): Serve;

export function serve(
  api: Tree,
  {
    guards,
    work,
    report = reportToConsole,
    changed = () => {},
  }: {
    guards: { [name: string]: RuntimeHalf<null> };
    work: RuntimeWork<RuntimeHandler<null>>;
    report?: Report;
    changed?: (
      saved: Omit<Saved<Tree>, "given"> & { given: RuntimeGives },
    ) => Promise<void> | void;
  },
): Serve {
  const server = createServer<null>(api, { guards, work, report, changed });

  return (path, asked) => server(path, asked, null);
}
