import type { Tree } from "src/index";
import { failure, guard, query, request } from "src/index";
import { signedIn } from "src/shop/api.fixture";
import { createSmall } from "src/shop/createSmall.fixture";
import type { Next, Person, User } from "src/shop/createSmall.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { z } from "zod";

const FolderId = z.string();
const QuoteId = z.string();
const Quote = z.object({ id: QuoteId, text: z.string() });

const mine = guard("mine", {
  after: [signedIn],
  reads: z.object({ folder: FolderId }),
  fails: [failure("folderNotFound", 404)],
});

const parts = {
  output: Quote,
  fails: [failure("quoteNotFound", 404)],
  needs: [signedIn, mine],
  holds: { thing: "quote", as: "one", id: "id" },
};

export const quotes = pretend<Tree>({
  quotes: {
    list: query({
      input: z.object({ folder: FolderId }),
      output: z.array(Quote),
      fails: [],
      needs: [signedIn, mine],
      holds: { thing: "quote", as: "many", id: "id" },
    }),
    get: query(
      pretend<never>({
        ...parts,
        input: z.object({ folder: FolderId, id: QuoteId }),
      }),
    ),
    edit: request(
      pretend<never>({
        ...parts,
        input: z.object({ folder: FolderId, id: QuoteId, text: z.string() }),
        twice: "harmless",
      }),
    ),
  },
});

const mineHalf = async (
  { user, input }: User & { input: { folder: string } },
  next: Next,
) => {
  if (input.folder !== `folder_${user.id}`) {
    return { status: "folderNotFound" };
  }

  return next({});
};

/** Quotes in folders. A guard asks whose the folder is, and `isAsked` says whether the work asks if the quote is in there. */
export const createQuotes = ({ isAsked }: { isAsked: boolean }) =>
  createSmall(quotes, {
    guards: { mine: mineHalf },
    samples: {
      quotes: {
        list: ({ id }: Person) => ({ folder: `folder_${id}` }),
        get: ({ id }: Person) => ({
          folder: `folder_${id}`,
          id: `quote_${id}1`,
        }),
        edit: ({ id }: Person) => ({
          folder: `folder_${id}`,
          id: `quote_${id}1`,
          text: "new",
        }),
      },
    },
    create: () => {
      const rows = new Map(
        ["ada", "bob"].map((id) => [
          `quote_${id}1`,
          { id: `quote_${id}1`, folder: `folder_${id}`, text: id },
        ]),
      );

      const find = ({ id, folder }: { id: string; folder: string }) => {
        const row = rows.get(id);

        if (isAsked && row?.folder !== folder) {
          return undefined;
        }

        return row;
      };

      return {
        quotes: {
          list: async ({ folder }: { folder: string }) =>
            [...rows.values()].filter((one) => one.folder === folder),
          get: async (input: { id: string; folder: string }) =>
            find(input) ?? { status: "quoteNotFound" },
          edit: async ({
            text,
            ...input
          }: {
            id: string;
            folder: string;
            text: string;
          }) => {
            const row = find(input);

            if (row === undefined) {
              return { status: "quoteNotFound" };
            }

            rows.set(row.id, { ...row, text });

            return { ...row, text };
          },
        },
      };
    },
  });
