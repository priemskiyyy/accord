import type { Work } from "src/server";
import type { Api } from "src/shop/api.fixture";
import type { World } from "src/shop/createWorld.fixture";
import { cutPage } from "src/shop/cutPage.fixture";
import type { QuoteRow } from "src/shop/gives.fixture";

const MOST = 5;

export const createWork = (world: World): Work<Api> => ({
  folders: {
    list: async (_, { user }) => world.getOwn(user),
    get: async (_, { folder }) => folder,
    create: async ({ name }, { user }) => {
      if (world.getOwn(user).length >= MOST) {
        return { status: "folderLimit", most: MOST };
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
    },
    rename: async ({ name }, { folder }) => {
      const next = { ...folder, name, revision: folder.revision + 1 };

      world.folders.set(folder.id, next);

      return next;
    },
    delete: async (_, { folder }) => {
      world.folders.delete(folder.id);

      return folder;
    },
    quotes: {
      list: async ({ cursor }, { folder }) =>
        cutPage(
          world.quotes.filter((one) => one.folder === folder.id),
          cursor,
        ),
      add: async ({ text }, { folder }) => {
        const quote: QuoteRow = {
          id: `quote_${world.next()}`,
          folder: folder.id,
          text,
          mood: "brave",
        };

        world.quotes.push(quote);

        return quote;
      },
    },
  },
  widget: {
    get: async (_, { user }) => {
      const own = world.getOwn(user);

      return {
        folders: own.length,
        quotes: world.quotes.filter(({ folder }) =>
          own.some(({ id }) => id === folder),
        ).length,
      };
    },
  },
});
