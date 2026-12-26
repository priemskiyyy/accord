import { failure, guard, query, request } from "@priemskiyyy/accord";
import * as guards from "@priemskiyyy/accord/guards";
import { keep, serve } from "@priemskiyyy/accord/server";
import { refuseWith } from "@priemskiyyy/accord/testing";
import type { Force, Samples, World } from "@priemskiyyy/accord/testing";
import type { Sql, TransactionSql } from "postgres";
import { postgres } from "src/postgres";
import type { FolderRow } from "src/testing/gives.fixture";
import { z } from "zod";

// An app as somebody would write it, on a real database. What is wrong with it can be put in.

const MOST = 5;

const FolderId = z.string().startsWith("folder_");

const Folder = z.object({
  id: FolderId,
  name: z.string(),
  revision: z.number(),
});

const Name = z.string().trim().min(1).max(40);

const signedIn = guard("signedIn", {
  isDoor: true,
  fails: [failure("signedOut", 401)],
});

const mine = guard("mine", {
  after: [signedIn],
  reads: z.object({ id: FolderId }),
  fails: [failure("folderNotFound", 404)],
});

const once = guards.once({ after: [signedIn] });
const limit = guards.limit({ after: [signedIn], follows: [once] });

export const board = {
  folders: {
    list: query({
      input: z.object({}),
      output: z.array(Folder),
      fails: [],
      needs: [signedIn],
      holds: { thing: "folder", as: "many", id: "id", version: "revision" },
    }),
    get: query({
      input: z.object({ id: FolderId }),
      output: Folder,
      fails: [],
      needs: [signedIn, mine],
      holds: { thing: "folder", as: "one", id: "id", version: "revision" },
    }),
    add: request({
      input: z.object({ name: Name }),
      output: Folder,
      fails: [failure("folderLimit", 409, z.object({ most: z.number() }))],
      needs: [signedIn, once, limit("100000 per day")],
      holds: { thing: "folder", as: "one", id: "id", version: "revision" },
    }),
    rename: request({
      input: z.object({ id: FolderId, name: Name }),
      output: Folder,
      fails: [],
      needs: [signedIn, mine],
      holds: { thing: "folder", as: "one", id: "id", version: "revision" },
      twice: "harmless",
    }),
  },
};

export type Board = typeof board;

type Person = { id: string; folder: string };

export const samples: Samples<Board, Person> = {
  folders: {
    list: () => ({}),
    get: ({ folder }) => ({ id: folder }),
    add: () => ({ name: "New" }),
    rename: ({ folder }) => ({ id: folder, name: "Other" }),
  },
};

/** What is wrong with the app: one write reads first and saves what it has read, or a rule is asked before the row is there. */
export type Mistakes = { isLastOneKept?: boolean; isRuleAskedFirst?: boolean };

const TABLES = `
  drop table if exists folders;
  drop table if exists people;
  create table people (id text primary key);
  create table folders (
    id text primary key,
    owner text not null references people (id),
    name text not null,
    revision integer not null default 1
  );
  insert into people (id) values ('ada'), ('bob');
  insert into folders (id, owner, name) values
    ('folder_ada', 'ada', 'Ada'),
    ('folder_bob', 'bob', 'Bob');
  truncate accord_once, accord_limits;
`;

const need = (row: FolderRow | undefined) => {
  if (row === undefined) {
    throw new Error("The row is gone.");
  }

  return row;
};

const createPerson = (id: string) => ({ id, folder: `folder_${id}` });

/** Makes the world of the board, new each time, in one database. */
export const createBoard =
  (sql: Sql, { isLastOneKept = false, isRuleAskedFirst = false }: Mistakes) =>
  async (force: Force | null): Promise<World<Person>> => {
    await sql.unsafe(TABLES);

    const count = async (tx: TransactionSql, owner: string) => {
      const [row] = await tx<{ used: number }[]>`
        select count(*)::int as used from folders where owner = ${owner}
      `;

      return row?.used ?? 0;
    };

    return {
      ada: createPerson("ada"),
      bob: createPerson("bob"),
      headersOf: (person) => {
        if (person === null) {
          return new Headers();
        }

        return new Headers({ authorization: person.id });
      },
      serve: serve(board, {
        report: () => "e1",
        guards: refuseWith(
          {
            signedIn: async ({ headers }, next) => {
              const id = headers.get("authorization") ?? "";

              const [user] = await sql<{ id: string }[]>`
                select id from people where id = ${id}
              `;

              if (user === undefined) {
                return { status: "signedOut" };
              }

              return next({ user });
            },
            mine: async ({ user, input }, next) => {
              const [folder] = await sql<FolderRow[]>`
                select id, name, revision from folders
                where id = ${input.id} and owner = ${user.id}
              `;

              if (folder === undefined) {
                return { status: "folderNotFound" };
              }

              return next({ folder });
            },
            ...keep({
              store: postgres({ sql }),
              who: ({ user }) => user.id,
            }),
          },
          force,
        ),
        work: {
          folders: {
            list: async (_, { user }) => sql<FolderRow[]>`
              select id, name, revision from folders
              where owner = ${user.id} order by id
            `,
            get: async (_, { folder }) => folder,
            add: async ({ name }, { user, tx }) => {
              if (!isRuleAskedFirst) {
                // Whoever adds holds the person, so the next one counts what this one has added.
                await tx`select id from people where id = ${user.id} for update`;
              }

              if ((await count(tx, user.id)) >= MOST) {
                return { status: "folderLimit", most: MOST };
              }

              if (isRuleAskedFirst) {
                // Only the fifth folder of each person can break the rule, so there are two chances in a run. Something slow in between makes them good ones.
                await tx`select pg_sleep(0.05)`;
              }

              const [row] = await tx<FolderRow[]>`
                insert into folders (id, owner, name)
                values (${`folder_${crypto.randomUUID()}`}, ${user.id}, ${name})
                returning id, name, revision
              `;

              return need(row);
            },
            rename: async ({ id, name }, { folder }) => {
              if (isLastOneKept) {
                const [row] = await sql<FolderRow[]>`
                  update folders
                  set name = ${name}, revision = ${folder.revision + 1}
                  where id = ${id} returning id, name, revision
                `;

                return need(row);
              }

              const [row] = await sql<FolderRow[]>`
                update folders set name = ${name}, revision = revision + 1
                where id = ${id} returning id, name, revision
              `;

              return need(row);
            },
          },
        },
      }),
    };
  };

/** The rule that only the app knows. */
export const checkBoard = async (sql: Sql) => {
  const rows = await sql<{ owner: string; used: number }[]>`
    select owner, count(*)::int as used from folders
    group by owner having count(*) > ${MOST}
  `;

  return rows.map(() => "somebody has more than five folders");
};
