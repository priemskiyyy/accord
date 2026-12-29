# Accord on PostgreSQL

Keeps the answers of `once` and the counts of `limit` of [Accord](https://github.com/priemskiyyy/accord) in your PostgreSQL. The answer is saved in the same transaction as the work: either both are there, or neither is.

```ts only-types
import { postgres, schema } from "@priemskiyyy/accord-postgres";
import { keep } from "@priemskiyyy/accord/server";
import postgresjs from "postgres";

const sql = postgresjs("postgres://localhost/shop");

// In a migration of yours.
await sql.unsafe(schema);

export const halves = keep({
  store: postgres({ sql }),
  who: ({ user }: { user: { id: string } }) => user.id,
});
```

It speaks through the client that you have: postgres.js or Bun as above, `pg` with `/pg`, Drizzle with `/drizzle`, Kysely with `/kysely`, and anything else with a `driver`. The work gets the transaction of that client as `tx`.

**The client of Bun needs Bun 1.5.0 or newer**, because a query that the work builds inside of the transaction and sends after its end is still saved on Bun 1.4.2.

[Storing](https://github.com/priemskiyyy/accord/blob/main/docs/storing.md) says how long a second request waits, how many may work at once, and when to forget.

MIT
