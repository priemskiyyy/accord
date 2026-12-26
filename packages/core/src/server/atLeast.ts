import type { Answered } from "src/server/types/Answered";
import type { Nothing } from "src/server/types/internal/Nothing";
import type { Next } from "src/server/types/Next";

type Version = `${number}.${number}.${number}`;

const parse = (version: string) =>
  version
    .replace(/^v/, "")
    .split(/[.-]/)
    .map((part) => Number.parseInt(part, 10));

/** `1.10.0` is newer than `1.9.9`, and a version that nobody can read is older than all. */
const isOlder = (one: string, other: Version) => {
  const mine = parse(one);

  for (const [at, part] of parse(other).entries()) {
    const own = mine[at] ?? 0;

    if (own !== part) {
      return !(own > part);
    }
  }

  return false;
};

/**
 * The server's half of `version`. An app that is older than this hears `outdated`, and what the least version is.
 *
 * @example
 * ```ts
 * const guards: Guards<Api> = { version: atLeast("1.4.0") };
 * ```
 */
export const atLeast =
  (least: Version) =>
  async (
    { sent }: { sent: { app: string } },
    next: Next<Nothing>,
  ): Promise<Answered | { status: "outdated"; least: string }> => {
    if (isOlder(sent.app, least)) {
      return { status: "outdated", least };
    }

    return next({});
  };
