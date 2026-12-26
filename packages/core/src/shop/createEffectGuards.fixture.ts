import { Effect } from "effect";
import { given, inTime, keep, refuse } from "src/effect";
import type { EffectGuards } from "src/effect";
import { signedIn } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import type { World } from "src/shop/createWorld.fixture";

export const createEffectGuards = (world: World): EffectGuards<Api> => ({
  signedIn: Effect.fnUntraced(function* ({ headers }, next) {
    const user = world.users.get(headers.get("authorization") ?? "");

    if (user === undefined) {
      return yield* refuse({ status: "signedOut" });
    }

    return yield* next({ user });
  }),
  plan: Effect.fnUntraced(function* ({ options }, next) {
    const { user } = yield* given(signedIn);

    if (user.plan !== options) {
      return yield* refuse({ status: "planNeeded", plan: options });
    }

    return yield* next({});
  }),
  mine: Effect.fnUntraced(function* ({ input }, next) {
    const { user } = yield* given(signedIn);
    const folder = world.folders.get(input.id);

    if (folder?.owner !== user.id) {
      return yield* refuse({ status: "folderNotFound" });
    }

    return yield* next({ folder });
  }),
  within: inTime,
  ...keep({
    store: world.store,
    who: Effect.map(given(signedIn), ({ user }) => user.id),
  }),
});
