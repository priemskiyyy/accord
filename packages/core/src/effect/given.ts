import { Effect } from "effect";
import { toService } from "src/effect/toService";
import type { GivesOf } from "src/server/types/GivesOf";

/**
 * What a guard of this operation has given. Work that asks for something that none of its guards gives does not compile.
 *
 * @example
 * ```ts
 * const get = () => Effect.map(given(mine), ({ folder }) => folder);
 * ```
 */
export const given = <Name extends string>(guard: { name: Name }) =>
  Effect.service(toService<Name, GivesOf<Name>>(guard.name));
