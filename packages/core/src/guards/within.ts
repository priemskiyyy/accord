import { failure } from "src/contract/utils/failure";
import { guard } from "src/contract/utils/guard";
import { parseSeconds } from "src/guards/parseSeconds";
import type { Seconds } from "src/guards/types/Seconds";
import { z } from "zod";

/** Answers `tookTooLong` after this time. Only for a read: nobody knows whether a write that was given up has happened. */
export const within = guard("within", {
  only: "query",
  takes: z.custom<Seconds>(
    (time) => typeof time === "string" && parseSeconds(time) !== null,
    "A time is a whole number of seconds, such as `5s`.",
  ),
  fails: [failure("tookTooLong", 504)],
});
