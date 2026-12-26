import { Effect } from "effect";
import { given, refuse } from "src/effect";
import type { EffectWork } from "src/effect";
import { mine, signedIn } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import type { World } from "src/shop/createWorld.fixture";
import { cutPage } from "src/shop/cutPage.fixture";
import type { QuoteRow } from "src/shop/gives.fixture";

const MOST = 5;

export const createEffectWork = (world: World): EffectWork<Api> => ({
  folders: {
    list: () => Effect.map(given(signedIn), ({ user }) => world.getOwn(user)),
    get: () => Effect.map(given(mine), ({ folder }) => folder),
    create: Effect.fnUntraced(function* ({ name }) {
      const { user } = yield* given(signedIn);

      if (world.getOwn(user).length >= MOST) {
        return yield* refuse({ status: "folderLimit", most: MOST });
      }

      const row = {
        id: `folder_${world.next()}`,
        name,
        revision: 1,
        owner: user.id,
        secret: "s3cret",
      };

      world.folders.set(row.id, row);

      return row;
    }),
    rename: Effect.fnUntraced(function* ({ name }) {
      const { folder } = yield* given(mine);
      const next = { ...folder, name, revision: folder.revision + 1 };

      world.folders.set(folder.id, next);

      return next;
    }),
    delete: Effect.fnUntraced(function* () {
      const { folder } = yield* given(mine);

      world.folders.delete(folder.id);

      return folder;
    }),
    quotes: {
      list: Effect.fnUntraced(function* ({ cursor }) {
        const { folder } = yield* given(mine);

        return cutPage(
          world.quotes.filter((one) => one.folder === folder.id),
          cursor,
        );
      }),
      add: Effect.fnUntraced(function* ({ text }) {
        const { folder } = yield* given(mine);

        const quote: QuoteRow = {
          id: `quote_${world.next()}`,
          folder: folder.id,
          text,
          mood: "brave",
        };

        world.quotes.push(quote);

        return quote;
      }),
    },
  },
  widget: {
    get: Effect.fnUntraced(function* () {
      const { user } = yield* given(signedIn);
      const own = world.getOwn(user);

      return {
        folders: own.length,
        quotes: world.quotes.filter(({ folder }) =>
          own.some(({ id }) => id === folder),
        ).length,
      };
    }),
  },
});
