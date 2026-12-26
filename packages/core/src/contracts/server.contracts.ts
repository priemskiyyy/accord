import type { Equal } from "src/contracts/equal.fixture";
import { failure, guard, query, request } from "src/index";
import { keep, memory, serve } from "src/server";
import type { GivenTo, Guards, HalfOf, Work } from "src/server";
import { limit, once, signedIn } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import type { FolderRow, User } from "src/shop/gives.fixture";
import { z } from "zod";

const none = z.object({});
const other = guard("other", { after: [signedIn] });
const loud = guard("loud", { after: [signedIn] });

declare module "src/server" {
  interface Gives {
    other: { user: { name: string } };
    loud: { headers: string };
  }
}

type W = Work<Api>;
type G = Guards<Api>;

// What the work gets.
true satisfies Equal<
  GivenTo<Api["folders"]["rename"]>,
  { user: User; folder: FolderRow }
>;
true satisfies Equal<
  GivenTo<Api["folders"]["create"]>,
  { user: User; tx: unknown }
>;

const clash = {
  get: query({
    input: none,
    output: none,
    fails: [],
    needs: [signedIn, other],
  }),
};

export const lost = (given: GivenTo<(typeof clash)["get"]>) =>
  // @ts-expect-error both give `user`, and one of them would be lost
  given.user;

export const hidden: HalfOf<typeof loud> = async (_, next) =>
  // @ts-expect-error every guard is told `headers` already
  next({ headers: "x" });

// The work.

export const a: W["folders"]["get"] = async (_, { folder }) =>
  // @ts-expect-error the answer lacks the revision
  ({ id: folder.id, name: folder.name });

export const b: W["folders"]["get"] = async () =>
  // @ts-expect-error not a failure of this operation
  ({ status: "folderLimit", most: 1 });

// @ts-expect-error the list has no folder
export const c: W["folders"]["list"] = async (_, { folder }) => [folder];

export const more: W["folders"]["get"] = async (_, { folder }) => folder;

declare const row: FolderRow & { status: "deleted" | "there" };

const erased = {
  get: query({
    input: none,
    output: z.object({ id: z.string() }),
    fails: [failure("deleted", 410)],
    needs: [signedIn],
  }),
};

// @ts-expect-error a row that is `deleted` would leave as the failure `deleted`
export const withStatus: Work<typeof erased>["get"] = async () => row;

export const withoutStatus: Work<typeof erased>["get"] = async () => {
  const { status, ...more } = row;

  if (status === "deleted") {
    return { status };
  }

  return more;
};

// The guards.

// @ts-expect-error it forgets the operation
export const d: G["plan"] = async () => undefined;

// @ts-expect-error a refusal of somebody else
export const e: G["plan"] = async () => ({ status: "folderNotFound" });

// @ts-expect-error it lacks which plan is needed
export const e2: G["plan"] = async () => ({ status: "planNeeded" });

// @ts-expect-error `mine` has to give the folder
export const f: G["mine"] = async (_, next) => next({});

// @ts-expect-error `mine` reads the id, and nothing else
export const f2: G["mine"] = async ({ input: { name } }) => name;

// One half answers for every number that the contract has.
const limited = {
  few: query({
    input: none,
    output: none,
    fails: [],
    needs: [signedIn, limit("5 per day")],
  }),
  many: query({
    input: none,
    output: none,
    fails: [],
    needs: [signedIn, limit("50 per day")],
  }),
};

// @ts-expect-error the other operation has fifty
export const onlyFew: Guards<typeof limited>["limit"] = async (
  { options }: { options: "5 per day" },
  next,
) => next({ options });

// `keep` knows what the guards before it give.

export const kept: Pick<G, "once" | "limit"> = keep({
  store: memory(),
  who: ({ user }) => user.id,
});

export const keptWrong: Pick<G, "once" | "limit"> = keep({
  store: memory(),
  // @ts-expect-error a user has no such field
  who: ({ user }) => user.key,
});

export const keptLimit: Pick<Guards<typeof limited>, "limit"> = keep({
  store: memory(),
  who: ({ user }) => user.id,
});

/** Beside other guards, and without the other half of `keep`. */
export const besideOthers = (
  signedInHalf: Guards<typeof limited>["signedIn"],
): Guards<typeof limited> => ({
  signedIn: signedInHalf,
  ...keep({ store: memory(), who: ({ user }) => user.id }),
});

const onlyOnce = {
  add: request({
    input: none,
    output: none,
    fails: [],
    needs: [signedIn, once],
  }),
};

export const keptOnce: Pick<Guards<typeof onlyOnce>, "once"> = keep({
  store: memory(),
  who: ({ user }) => user.id,
});

// Nothing can be forgotten.

declare const api: Api;
declare const guards: G;
declare const work: W;

serve(api, { guards, work });

// @ts-expect-error nobody wrote the guard `plan`
serve(api, { guards: { ...guards, plan: undefined }, work });

// @ts-expect-error nobody does the work of the widget
serve(api, { guards, work: { folders: work.folders } });

serve(api, {
  guards,
  work,
  changed: ({ path, isGone, given }) => {
    path satisfies string;
    isGone satisfies boolean;
    // @ts-expect-error an operation without a door has no user
    given.user.id satisfies string;
    given.user?.id satisfies string | undefined;
  },
});
