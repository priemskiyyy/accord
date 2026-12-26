import { failure, guard, query, request } from "@priemskiyyy/accord";
import * as guards from "@priemskiyyy/accord/guards";
import { keep, serve } from "@priemskiyyy/accord/server";
import { refuseWith } from "@priemskiyyy/accord/testing";
import type { World, Force, Samples } from "@priemskiyyy/accord/testing";
import type { D1 } from "@priemskiyyy/d1";
import { connect } from "@priemskiyyy/d1";
import { d1 } from "src/d1";
import type { Reader } from "src/testing/gives.fixture";
import { z } from "zod";

// An app as somebody would write it on D1, where the work may begin again.

const MOST = 5;

const Book = z.object({ id: z.string(), name: z.string() });

const Count = z.object({ used: z.number() });

const signedIn = guard("signedIn", {
  isDoor: true,
  fails: [failure("signedOut", 401)],
});

const once = guards.once({ after: [signedIn] });
const limit = guards.limit({ after: [signedIn], follows: [once] });

export const shelf = {
  books: {
    list: query({
      input: z.object({}),
      output: z.array(Book),
      fails: [],
      needs: [signedIn],
      holds: { thing: "book", as: "many", id: "id" },
    }),
    add: request({
      input: z.object({ name: z.string().min(1).max(40) }),
      output: Book,
      fails: [failure("full", 409, z.object({ most: z.number() }))],
      needs: [signedIn, once, limit("100000 per day")],
      holds: { thing: "book", as: "one", id: "id" },
    }),
  },
};

export type Shelf = typeof shelf;

type Person = Reader;

export const samples: Samples<Shelf, Person> = {
  books: { list: () => ({}), add: () => ({ name: "New" }) },
};

export const TABLES = `
  drop table if exists books;
  create table books (id text primary key, owner text not null, name text not null);
  delete from accord_once;
  delete from accord_limits;
`;

/** Makes the world of the shelf in one database. With `isChecked: false`, the rule is asked, and nobody looks whether it still holds when the batch is saved. */
export const createShelf =
  (db: D1, reset: () => void, { isChecked }: { isChecked: boolean }) =>
  async (force: Force | null): Promise<World<Person>> => {
    const { ask, write } = connect(db);

    reset();

    return {
      ada: { id: "ada" },
      bob: { id: "bob" },
      headersOf: (person) => {
        if (person === null) {
          return new Headers();
        }

        return new Headers({ authorization: person.id });
      },
      serve: serve(shelf, {
        report: () => "e1",
        guards: refuseWith(
          {
            signedIn: async ({ headers }, next) => {
              const id = headers.get("authorization");

              if (id === null) {
                return { status: "signedOut" };
              }

              return next({ user: { id } });
            },
            ...keep({ store: d1({ db }), who: ({ user }) => user.id }),
          },
          force,
        ),
        work: {
          books: {
            list: async (_, { user }) => {
              const rows = await ask(
                "select id, name from books where owner = ?1 order by id",
                [user.id],
              );

              return z.array(Book).parse(rows);
            },
            add: async ({ name }, { user, tx }) => {
              const [row] = await ask(
                "select count(*) as used from books where owner = ?1",
                [user.id],
              );

              if (Count.parse(row).used >= MOST) {
                return { status: "full", most: MOST };
              }

              if (isChecked) {
                // In between somebody may have added another one. Then all of this begins again.
                tx.check(
                  "select 1 from (select count(*) as used from books where owner = ?1) where used < ?2",
                  [user.id, MOST],
                );
              }

              const id = crypto.randomUUID();

              tx.run(
                write(
                  "insert into books (id, owner, name) values (?1, ?2, ?3)",
                  [id, user.id, name],
                ),
              );

              return { id, name };
            },
          },
        },
      }),
    };
  };
