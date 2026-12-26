import * as guards from "src/guards";
import { failure, guard, open, pages, query, request } from "src/index";
import { z } from "zod";

// A small shop, with one of everything. Every layer is tested on it.

export const FolderId = z.string().startsWith("folder_");

export const Folder = z.object({
  id: FolderId,
  name: z.string(),
  revision: z.number(),
});

const Quote = z.object({
  id: z.string(),
  text: z.string(),
  mood: open(["calm", "brave"]),
});

export const signedIn = guard("signedIn", {
  isDoor: true,
  fails: [failure("signedOut", 401)],
});

export const plan = guard("plan", {
  after: [signedIn],
  takes: z.enum(["pro"]),
  fails: [failure("planNeeded", 402, z.object({ plan: z.string() }))],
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

const Name = z.string().trim().min(1).max(40);

export const api = {
  folders: {
    list: query({
      input: z.object({}),
      output: z.array(Folder),
      fails: [],
      needs: [signedIn, within("5s")],
      holds: { thing: "folder", as: "many", id: "id" },
    }),
    get: query({
      input: z.object({ id: FolderId }),
      output: Folder,
      fails: [],
      needs: [signedIn, mine],
      holds: { thing: "folder", as: "one", id: "id" },
    }),
    create: request({
      input: z.object({ name: Name }),
      output: Folder,
      fails: [failure("folderLimit", 409, z.object({ most: z.number() }))],
      needs: [signedIn, plan("pro"), once, limit("1000 per hour")],
    }),
    rename: request({
      input: z.object({ id: FolderId, name: Name }),
      output: Folder,
      fails: [],
      needs: [signedIn, plan("pro"), mine],
      holds: { thing: "folder", as: "one", id: "id", version: "revision" },
      twice: "harmless",
      soon: ({ id, name }) => ({ id, name }),
    }),
    delete: request({
      input: z.object({ id: FolderId }),
      output: z.object({ id: FolderId }),
      fails: [],
      needs: [signedIn, mine],
      holds: { thing: "folder", as: "gone", id: "id" },
    }),
    quotes: {
      list: pages({
        input: z.object({ id: FolderId }),
        item: Quote,
        fails: [],
        needs: [signedIn, mine],
        holds: { thing: "quote", as: "many", id: "id" },
      }),
      add: request({
        input: z.object({ id: FolderId, text: z.string().min(1).max(200) }),
        output: Quote,
        fails: [],
        needs: [signedIn, mine, once],
      }),
    },
  },
  widget: {
    get: query({
      input: z.object({}),
      output: z.object({ folders: z.number(), quotes: z.number() }),
      fails: [],
      needs: [signedIn],
      from: ["folders"],
    }),
  },
};

export type Api = typeof api;
