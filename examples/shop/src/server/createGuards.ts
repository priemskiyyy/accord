import { atLeast, inTime, keep, memory } from "@priemskiyyy/accord/server";
import type { Guards } from "@priemskiyyy/accord/server";
import type { Api } from "@/api/api";
import type { Shelf } from "@/server/createShelf";

/** The server's half of every guard. One that is missing does not compile. */
export const createGuards = (shelf: Shelf): Guards<Api> => ({
  signedIn: async ({ headers }, next) => {
    // The name alone is enough here. A real shop asks for a session.
    const id = headers.get("authorization")?.replace(/^Bearer /, "") ?? "";

    if (!shelf.hasUser(id)) {
      return { status: "signedOut" };
    }

    return next({ user: { id } });
  },
  mine: async ({ user, input }, next) => {
    const folder = shelf.folders.get(input.id);

    if (folder?.owner !== user.id) {
      return { status: "folderNotFound" };
    }

    return next({ folder });
  },
  version: atLeast("1.0.0"),
  within: inTime,
  ...keep({ store: memory(), who: ({ user }) => user.id }),
});
