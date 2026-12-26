import { memory } from "src/server";
import type { FolderRow, QuoteRow, User } from "src/shop/gives.fixture";

/** Two people, each with a folder and a quote, and one who has not paid. */
export const createWorld = () => {
  const users = new Map<string, User>([
    ["ada", { id: "ada", plan: "pro" }],
    ["bob", { id: "bob", plan: "pro" }],
  ]);

  const folders = new Map<string, FolderRow>();
  const quotes: QuoteRow[] = [];
  let count = 0;

  for (const owner of users.keys()) {
    const id = `folder_${owner}`;

    folders.set(id, {
      id,
      name: "First",
      revision: 1,
      owner,
      secret: "s3cret",
    });
    quotes.push({ id: `quote_${owner}`, folder: id, text: "Hi", mood: "calm" });
  }

  // Somebody who has paid nothing, and has nothing.
  users.set("cy", { id: "cy", plan: "free" });

  return {
    users,
    folders,
    quotes,
    store: memory(),
    next: () => {
      count += 1;

      return count;
    },
    getOwn: (user: User) =>
      [...folders.values()].filter(({ owner }) => owner === user.id),
  };
};

export type World = ReturnType<typeof createWorld>;
