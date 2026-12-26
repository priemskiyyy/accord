import { failure } from "src/contract/utils/failure";
import { guard } from "src/contract/utils/guard";
import { parseRate } from "src/guards/parseRate";
import type { Rate } from "src/guards/types/Rate";
import { z } from "zod";

/**
 * Lets in so many in a minute, an hour or a day, and says until when the others have to wait.
 *
 * It follows `once`, so that a request that is sent again is not counted again.
 *
 * @example
 * ```ts
 * export const limit = guards.limit({ after: [signedIn], follows: [once] });
 *
 * needs: [signedIn, once, limit("60 per minute")]
 * ```
 */
export const limit = <
  const After extends string,
  const Follows extends string,
>({
  after,
  follows,
}: {
  after: { name: After }[];
  follows: { name: Follows }[];
}) =>
  guard("limit", {
    after,
    follows,
    takes: z.custom<Rate>(
      (rate) => typeof rate === "string" && parseRate(rate) !== null,
      "A limit is a number and a time, such as `60 per minute`.",
    ),
    fails: [failure("limited", 429, z.object({ until: z.iso.datetime() }))],
  });
