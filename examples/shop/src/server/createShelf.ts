import type { FolderRow, QuoteRow, User } from "@/server/gives";

/** Where the folders are. A real shop has a database here. */
export const createShelf = () => {
  const users = new Set<string>();
  const folders = new Map<string, FolderRow>();
  const quotes = new Map<string, QuoteRow>();

  const addFolder = (owner: User, name: string) => {
    const folder: FolderRow = {
      id: `folder_${crypto.randomUUID()}`,
      name,
      revision: 1,
      owner: owner.id,
    };

    folders.set(folder.id, folder);

    return folder;
  };

  return {
    folders,
    quotes,
    addFolder,
    hasUser: (id: string) => users.has(id),
    /** Somebody new, with a folder to begin with. */
    signUp: (id: string) => {
      users.add(id);

      return { id, folder: addFolder({ id }, "First").id };
    },
    listFolders: (owner: User) =>
      [...folders.values()].filter((folder) => folder.owner === owner.id),
    listQuotes: (folder: FolderRow) =>
      [...quotes.values()].filter((quote) => quote.folder === folder.id),
  };
};

export type Shelf = ReturnType<typeof createShelf>;
