import { Context, Effect } from "effect";
import type { Equal } from "src/contracts/equal.fixture";
import { given, inTime, keep, refuse, serve, toPromise } from "src/effect";
import type {
  EffectGuards,
  EffectHalfOf,
  EffectServe,
  EffectWork,
} from "src/effect";
import { memory } from "src/server";
import type { Serve } from "src/server";
import { api, limit, mine, once, signedIn } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import type { FolderRow, User } from "src/shop/gives.fixture";

type G = EffectGuards<Api>;
type W = EffectWork<Api>;

class Database extends Context.Service<Database, { name: string }>()(
  "contracts/Database",
) {}

// What a guard gave.

const folder = Effect.map(given(mine), (gives) => gives);

true satisfies Equal<
  typeof folder extends Effect.Effect<infer Gives, never, infer _> ? Gives : 0,
  { folder: FolderRow }
>;

const user = Effect.map(given(signedIn), (gives) => gives.user);

true satisfies Equal<
  typeof user extends Effect.Effect<infer Value, never, infer _> ? Value : 0,
  User
>;

// Work asks only for what a guard of its operation gives.

export const a: W["folders"]["get"] = () =>
  Effect.map(given(mine), (gives) => gives.folder);

export const b: W["folders"]["list"] = () =>
  // @ts-expect-error the list has no folder
  Effect.map(given(mine), (gives) => [gives.folder]);

export const c: W["folders"]["rename"] = () =>
  // @ts-expect-error `rename` has no `once`, so there is no transaction
  Effect.andThen(
    given(once),
    Effect.map(given(mine), (gives) => gives.folder),
  );

export const d: W["folders"]["get"] = () =>
  // @ts-expect-error nobody said that it needs the database
  Effect.andThen(
    Database,
    Effect.map(given(mine), (gives) => gives.folder),
  );

export const d2: EffectWork<Api, Database>["folders"]["get"] = () =>
  Effect.andThen(
    Database,
    Effect.map(given(mine), (gives) => gives.folder),
  );

// Failures are failures.

export const e: W["folders"]["create"] = () =>
  refuse({ status: "folderLimit", most: 5 });

export const f: W["folders"]["get"] = () =>
  // @ts-expect-error not a failure of this operation
  refuse({ status: "folderLimit", most: 5 });

export const f2: W["folders"]["create"] = () =>
  // @ts-expect-error it lacks how many there may be
  refuse({ status: "folderLimit" });

// @ts-expect-error an error of a library is nothing that the contract knows
export const f3: W["folders"]["list"] = () => Effect.fail(new Error("no"));

export const f4: W["folders"]["get"] = () =>
  // @ts-expect-error the answer lacks the revision
  Effect.map(given(mine), (gives) => ({
    id: gives.folder.id,
    name: gives.folder.name,
  }));

// The guards.

// @ts-expect-error it forgets the operation
export const g: G["plan"] = () => Effect.void;

// @ts-expect-error a refusal of somebody else
export const h: G["plan"] = () => refuse({ status: "folderNotFound" });

// @ts-expect-error `mine` has to give the folder
export const i: G["mine"] = (_, next) => next({});

export const j: G["signedIn"] = (_, next) =>
  // @ts-expect-error nobody signs in before `signedIn`
  Effect.flatMap(given(signedIn), next);

export const k: EffectHalfOf<typeof mine, Database> = Effect.fnUntraced(
  function* ({ input }, next) {
    const { name } = yield* Database;
    const gives = yield* given(signedIn);

    if (input.id !== name) {
      return yield* refuse({ status: "folderNotFound" });
    }

    return yield* next({
      folder: {
        id: input.id,
        name,
        revision: 1,
        owner: gives.user.id,
        secret: "",
      },
    });
  },
);

// `keep` and `inTime` fit.

export const kept: Pick<G, "once" | "limit" | "within"> = {
  within: inTime,
  ...keep({
    store: memory(),
    who: Effect.map(given(signedIn), (gives) => gives.user.id),
  }),
};

export const keptWrong: Pick<G, "once" | "limit"> = keep({
  store: memory(),
  // @ts-expect-error a user has no such field
  who: Effect.map(given(signedIn), (gives) => gives.user.key),
});

// @ts-expect-error neither `once` nor `limit` comes after `mine`
export const keptEarly: Pick<G, "once" | "limit"> = keep({
  store: memory(),
  who: Effect.map(given(mine), (gives) => gives.folder.id),
});

// @ts-expect-error `limit` gives nothing
export const nothing = Effect.map(given(limit), (gives) => gives.tx);

// The server.

declare const guards: EffectGuards<Api, Database>;
declare const work: EffectWork<Api, Database>;

const server = serve(api, { guards, work });

true satisfies Equal<typeof server, EffectServe<Database>>;

// @ts-expect-error it needs the database
toPromise(server) satisfies Serve;

toPromise(server, Context.make(Database, { name: "main" })) satisfies Serve;

// @ts-expect-error nobody does the work of the widget
serve(api, { guards, work: { folders: work.folders } });

// @ts-expect-error nobody wrote the guard `plan`
serve(api, { guards: { ...guards, plan: undefined }, work });

serve(api, {
  guards,
  work,
  changed: ({ given: gives }) => {
    // @ts-expect-error an operation without a door has no user
    gives.user.id satisfies string;

    return Effect.void;
  },
});
