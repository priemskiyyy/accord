---
title: Storing once and limit
description: "Where the answers of once and the counts of limit are: PostgreSQL, D1, or a store of your own."
---

# Storing `once` and `limit`

`memory()` is for tests, and for a server that is only one process and may forget. Everything else needs a database, and it is the one that the work writes into: the answer and the work are saved in one transaction.

## PostgreSQL

```sh
npm install @priemskiyyy/accord-postgres
```

```ts only-types
import { postgres, schema } from "@priemskiyyy/accord-postgres";
import { keep } from "@priemskiyyy/accord/server";
import postgresjs from "postgres";

const sql = postgresjs("postgres://localhost/shop");

// In a migration of yours. It makes two tables, `accord_once` and `accord_limits`.
await sql.unsafe(schema);

export const store = postgres({ sql });

export const halves = keep({
  store,
  who: ({ user }: { user: { id: string } }) => user.id,
});
```

| Your client      | What you write                                                      |
| ---------------- | ------------------------------------------------------------------- |
| postgres.js, Bun | `postgres({ sql })` from `@priemskiyyy/accord-postgres`             |
| `pg`             | `pg({ pool })` from `@priemskiyyy/accord-postgres/pg`               |
| Drizzle          | `drizzle({ db })` from `@priemskiyyy/accord-postgres/drizzle`       |
| Kysely           | `kysely({ db, atOnce })` from `@priemskiyyy/accord-postgres/kysely` |
| something else   | `postgres({ driver, atOnce })`                                      |

A guard that comes after `once` and the work get `tx`, the transaction of your client. Say its type in `interface Gives`: `once: { tx: TransactionSql }`. Write with it, and with nothing else, or what you write stays when the request is refused.

The same `tx` works for a job of [Relay](https://github.com/priemskiyyy/relay). So a job is there exactly when the write is.

- `patience: "5s"` is how long a second request with the same key waits for the first one. Then it hears `underWay`, and the client asks again.
- `atOnce` is how many may work inside of `once` at the same moment. Each of them holds a connection, and `limit` needs one beside it, so it is one less than your pool has. More than that is an error at the start. Kysely and a driver of yours do not tell how many connections there are, so there you say it. Two stores over the same client share one count, so they have to say the same number.

A `statement_timeout` of yours that ends the waiting counts as `patience` that is over. When the work itself ends the transaction, with a `commit` or a `rollback` of its own, that is an error: the answer could not be saved with it any more.

`tx` ends with the work. Whoever keeps it and asks later gets an error, and never writes into the transaction of somebody else. **With the client of Bun that needs Bun 1.5.0 or newer**, because a query that the work builds inside of the transaction and sends after its end is still saved on Bun 1.4.2.

PostgreSQL 14 to 19 work. So does PgBouncer between your server and the database, also with `pool_mode = transaction`. Three things are different then. It refuses what a client sets when it connects, so set a `statement_timeout` for the role or the database. An older PgBouncer needs a client that prepares nothing, which is `prepare: false` in postgres.js. And its pool has to be larger than the `atOnce` of all your servers together, because each `once` holds a connection there as well.

## D1

```sh
npm install @priemskiyyy/accord-d1
```

```ts only-types
import { d1, schema } from "@priemskiyyy/accord-d1";

// `env.DB` of a Worker.
export const createStore = (db: Parameters<typeof d1>[0]["db"]) => d1({ db });

// In a migration of yours.
console.log(schema);
```

Say the type of `tx` in `interface Gives`: `once: { tx: D1Tx }`. It has two functions, and neither of them asks the database at once:

```ts only-types
import { d1 } from "@priemskiyyy/accord-d1";
import type { D1Tx } from "@priemskiyyy/accord-d1";

type Db = Parameters<typeof d1>[0]["db"];

/** One row while there is room, and none when the five are full. */
const ROOM =
  "select count(*) as used from folders where owner = ?1 having used < 5";

export const addFolder = async (db: Db, tx: D1Tx, owner: string) => {
  const { results } = await db.prepare(ROOM).bind(owner).all();

  if (results.length === 0) {
    return { status: "full" };
  }

  // Somebody may add one before this is saved. Then the work begins again.
  tx.check(ROOM, [owner]);
  tx.run(db.prepare("insert into folders (owner) values (?1)").bind(owner));

  return { status: "ok" };
};
```

D1 has no transaction that stays open, only a batch. So `tx` collects, and everything is sent when the work is done. This is what that promises:

- What you gave to `tx.run` and the answer of `once` are saved together, or not at all.
- Every `tx.check` is asked again in the same batch, before the first write. If one finds no row, nothing is saved, and the work begins again. After 15 seconds of that it is an error.
- The same key is saved once, also when two requests come at the same moment, or when the answer of D1 is lost on its way.

And this is what it does not promise, though a transaction in PostgreSQL does:

- **It locks nothing.** The work may run twice and be saved once. So do nothing in it that must not happen twice, such as a call to another company.
- **It does not see its own writes.** What you read comes from the database as it is at that moment, without what `tx` has collected, and two questions may see two states.
- **It does not notice what you have read.** Whatever you decide by needs a `tx.check`.
- **It holds only what goes through `tx`.** What you write with `env.DB` itself is there at once, and stays when the request is refused.

## Forgetting

Answers are kept until you forget them. A day is long enough, because no client asks again after that. Call it from a job of yours:

```ts
import { memory } from "@priemskiyyy/accord/server";

const store = memory();
const DAY = 24 * 60 * 60 * 1000;

const gone = await store.forget(new Date(Date.now() - DAY));

console.log(gone);
```

## For slow work

`once` holds its transaction while the work runs. That is right for work in the database, and wrong for a call to another company that takes a second. Write a job with `tx`, answer at once, and let the job call them. [Dial](https://github.com/priemskiyyy/dial) and [Relay](https://github.com/priemskiyyy/relay) do that part.

## A store of your own

A store has three functions: `once`, `limit` and `forget`. `testStore` holds yours against the same laws as ours:

```ts
import { memory } from "@priemskiyyy/accord/server";
import { testStore } from "@priemskiyyy/accord/testing";
import { test } from "vitest";

testStore({
  test,
  // The memory has no transaction, so nothing can be taken back there.
  canRollBack: false,
  create: async () => {
    const texts: string[] = [];

    return {
      store: memory(),
      // The next server has a memory of its own. For a database, open a second store here.
      other: null,
      write: (_, text) => {
        texts.push(text);
      },
      written: async () => texts,
    };
  },
});
```
