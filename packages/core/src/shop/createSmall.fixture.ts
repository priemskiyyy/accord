import type { Tree } from "src/index";
import { keep, memory, serve } from "src/server";
import { pretend } from "src/shop/pretend.fixture";
import type { AttackOptions } from "src/testing";
import { refuseWith } from "src/testing";

export type Person = { id: string; at: number };
export type Next = (gives: object) => Promise<unknown>;
export type User = { user: { id: string } };

const ada = { id: "ada", at: 1 };
const bob = { id: "bob", at: 2 };

const door = async ({ headers }: { headers: Headers }, next: Next) => {
  const id = headers.get("authorization");

  if (id === null) {
    return { status: "signedOut" };
  }

  return next({ user: { id } });
};

/** What a trial has to know of a small server. The types have no part in it, as most of what stands here is wrong on purpose. */
export const createSmall = (
  tree: Tree,
  {
    samples,
    guards = {},
    create,
    refused = {},
    ...more
  }: {
    samples: object;
    guards?: { [name: string]: unknown };
    /** The work, made anew for each world. */
    create: () => object;
    shared?: string[];
    /** Who is refused by a guard. */
    refused?: { [guard: string]: Person } | undefined;
  },
): AttackOptions<Tree, Person> =>
  pretend({
    ...more,
    samples,
    create: (force: Parameters<typeof refuseWith>[1]) => ({
      ada,
      bob,
      refused,
      headersOf: (person: Person | null) =>
        new Headers(person === null ? {} : { authorization: person.id }),
      serve: serve(
        tree,
        pretend({
          guards: refuseWith(
            pretend<object>({
              signedIn: door,
              ...keep({
                store: memory(),
                who: ({ user }: User) => user.id,
              }),
              ...guards,
            }),
            force,
          ),
          work: create(),
          report: () => "e1",
        }),
      ),
    }),
  });
