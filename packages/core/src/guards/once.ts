import { failure } from "src/contract/utils/failure";
import { guard } from "src/contract/utils/guard";
import { z } from "zod";

/**
 * Sent again, the write is still done once, and the client hears the same answer. The client makes the key by itself, or `createKey` of the app does.
 *
 * `after` names the guard that says who asks, as the key belongs to a person.
 *
 * @example
 * ```ts
 * export const once = guards.once({ after: [signedIn] });
 * ```
 */
export const once = <const After extends string>({
  after,
}: {
  after: { name: After }[];
}) =>
  guard("once", {
    after,
    only: "request",
    sends: z.object({ key: z.string().min(1).max(255) }),
    fails: [failure("underWay", 409), failure("keyReused", 422)],
  });
