import type { Work } from "@priemskiyyy/accord/server";
import type { Api } from "@/api/api";
import type { Shelf } from "@/server/createShelf";
import type { QuoteRow } from "@/server/gives";

const MOST = 50;
const PAGE = 10;

/** What the shop does. The guards have been asked already, so a folder is one that belongs to whoever asks. */
export const createWork = (shelf: Shelf): Work<Api> => ({
  folders: {
    list: async (_, { user }) => shelf.listFolders(user),
    get: async (_, { folder }) => folder,
    create: async ({ name }, { user }) => {
      if (shelf.listFolders(user).length >= MOST) {
        return { status: "folderLimit", most: MOST };
      }

      return shelf.addFolder(user, name);
    },
    rename: async ({ name }, { folder }) => {
      // Somebody else may have changed it since `mine` has looked.
      const { revision } = shelf.folders.get(folder.id) ?? folder;
      const after = { ...folder, name, revision: revision + 1 };

      shelf.folders.set(folder.id, after);

      return after;
    },
    delete: async (_, { folder }) => {
      for (const quote of shelf.listQuotes(folder)) {
        shelf.quotes.delete(quote.id);
      }

      shelf.folders.delete(folder.id);

      return folder;
    },
    quotes: {
      list: async ({ cursor }, { folder }) => {
        const all = shelf.listQuotes(folder);
        const from = Number.parseInt(cursor ?? "0", 10);
        const to = from + PAGE;

        return {
          items: all.slice(from, to),
          next: to < all.length ? `${to}` : null,
        };
      },
      add: async ({ text }, { folder }) => {
        const quote: QuoteRow = {
          id: `quote_${crypto.randomUUID()}`,
          folder: folder.id,
          text,
          mood: "brave",
        };

        shelf.quotes.set(quote.id, quote);

        return quote;
      },
    },
  },
  widget: {
    get: async (_, { user }) => {
      const folders = shelf.listFolders(user);

      return {
        folders: folders.length,
        quotes: folders.flatMap(shelf.listQuotes).length,
      };
    },
  },
});
