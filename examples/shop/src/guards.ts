import { failure, guard } from "@priemskiyyy/accord";
import * as guards from "@priemskiyyy/accord/guards";
import { z } from "zod";
import { FolderId } from "@/schemas";

export const signedIn = guard("signedIn", {
  isDoor: true,
  fails: [failure("signedOut", 401)],
});

/** Whose folder it is, asked in one place. The work gets the folder, and never an id that nobody has looked at. */
export const mine = guard("mine", {
  after: [signedIn],
  reads: z.object({ id: FolderId }),
  fails: [failure("folderNotFound", 404)],
});

export const once = guards.once({ after: [signedIn] });
export const limit = guards.limit({ after: [signedIn], follows: [once] });
export const { version, within } = guards;
