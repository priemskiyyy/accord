import { fromPlain } from "src/effect/fromPlain";
import { atLeast as atLeastPlain } from "src/server/atLeast";

/**
 * The server's half of `version`. An app that is older than this hears `outdated`, and what the least version is.
 *
 * @example
 * ```ts
 * const guards: EffectGuards<Api> = { version: atLeast("1.4.0") };
 * ```
 */
export const atLeast = (least: Parameters<typeof atLeastPlain>[0]) =>
  fromPlain(atLeastPlain(least));
