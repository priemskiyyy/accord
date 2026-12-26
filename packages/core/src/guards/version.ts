import { failure } from "src/contract/utils/failure";
import { guard } from "src/contract/utils/guard";
import { z } from "zod";

/** The app says how old it is, and hears when it is too old for this server. */
export const version = guard("version", {
  sends: z.object({ app: z.string() }),
  fails: [failure("outdated", 426, z.object({ least: z.string() }))],
});
