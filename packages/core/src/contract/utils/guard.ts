import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { GuardDefinition } from "src/contract/types/GuardDefinition";
import type { Kind } from "src/contract/types/Kind";
import type { MadeGuard } from "src/contract/types/MadeGuard";
import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import type { Schema } from "src/contract/types/Schema";
import { loosen } from "src/contract/zod/loosen";

/**
 * Something that stands before the work and decides whether it may begin. This says what it is, and the server says how it decides.
 *
 * @example
 * ```ts
 * const signedIn = guard("signedIn", { isDoor: true, fails: [failure("signedOut", 401)] });
 *
 * const mine = guard("mine", {
 *   after: [signedIn],
 *   reads: z.object({ id: FolderId }),
 *   fails: [failure("folderNotFound", 404)],
 * });
 * ```
 */
export function guard<
  const Name extends string,
  Takes extends Schema | null = null,
  const Fails extends Failure[] = [],
  Sends extends ObjectSchema | null = null,
  Reads extends ObjectSchema | null = null,
  const After extends string = never,
  const Follows extends string = never,
  const Only extends Kind = Kind,
  const Door extends boolean = false,
>(
  name: Name,
  definition: GuardDefinition<
    Takes,
    Fails,
    Sends,
    Reads,
    After,
    Follows,
    Only,
    Door
  >,
): MadeGuard<Name, Takes, Fails, Sends, Reads, After, Follows, Only, Door>;

export function guard(
  name: string,
  {
    takes = null,
    fails = [],
    sends = null,
    reads = null,
    after = [],
    follows = [],
    only,
    isDoor = false,
  }: GuardDefinition<
    Schema | null,
    Failure[],
    ObjectSchema | null,
    ObjectSchema | null,
    string,
    string,
    Kind,
    boolean
  >,
): Guard | ((options: unknown) => Guard) {
  if (isDoor && reads !== null) {
    throw new Error(
      `Accord: "${name}" is a door and reads the input. A door comes before the input, or a stranger could learn something from it. Use \`anyone\`, and this guard after it.`,
    );
  }

  const make = (options: unknown): Guard => ({
    name,
    options,
    fails,
    sends,
    reads: reads === null ? null : loosen(reads),
    after: after.map((one) => one.name),
    follows: follows.map((one) => one.name),
    only: only ?? null,
    isDoor,
  });

  if (takes === null) {
    return make(null);
  }

  return (options) => make(takes.parse(options));
}
