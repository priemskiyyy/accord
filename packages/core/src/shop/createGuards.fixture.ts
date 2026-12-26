import { inTime, keep } from "src/server";
import type { Guards } from "src/server";
import type { Api } from "src/shop/api.fixture";
import type { World } from "src/shop/createWorld.fixture";

export const createGuards = (world: World): Guards<Api> => ({
  signedIn: async ({ headers }, next) => {
    const user = world.users.get(headers.get("authorization") ?? "");

    if (user === undefined) {
      return { status: "signedOut" };
    }

    return next({ user });
  },
  plan: async ({ user, options }, next) => {
    if (user.plan !== options) {
      return { status: "planNeeded", plan: options };
    }

    return next({});
  },
  mine: async ({ user, input }, next) => {
    const folder = world.folders.get(input.id);

    if (folder?.owner !== user.id) {
      return { status: "folderNotFound" };
    }

    return next({ folder });
  },
  within: inTime,
  ...keep({ store: world.store, who: ({ user }) => user.id }),
});
