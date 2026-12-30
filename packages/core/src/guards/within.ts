import type { Duration } from "@priemskiyyy/noon";
import { failure } from "src/contract/utils/failure";
import { guard } from "src/contract/utils/guard";
import { parseDuration } from "src/guards/parseDuration";
import { z } from "zod";

/** Answers `tookTooLong` after this time. Only for a read: nobody knows whether a write that was given up has happened. */
export const within = guard("within", {
  only: "query",
  takes: z.custom<Duration>(
    (time) => parseDuration(time) !== null,
    "A time is a number and a unit, such as `5s`, and at most 24 days.",
  ),
  fails: [failure("tookTooLong", 504)],
});
