# Accord on D1

Keeps the answers of `once` and the counts of `limit` of [Accord](https://github.com/priemskiyyy/accord) in Cloudflare D1.

```sh
npm install @priemskiyyy/accord @priemskiyyy/accord-d1
```

```ts only-types
import { d1, schema } from "@priemskiyyy/accord-d1";

// `env.DB` of a Worker.
export const createStore = (db: Parameters<typeof d1>[0]["db"]) => d1({ db });

// In a migration of yours.
console.log(schema);
```

The work gets `tx`, a `D1Tx`. D1 has no transaction that stays open, so `tx.run` collects what you write, and it is sent as one batch together with the answer: all of it is saved, or nothing. Nothing is locked until then. So the work may run twice, and what you read and decide by needs a `tx.check`. [Storing](https://github.com/priemskiyyy/accord/blob/main/docs/storing.md#d1) says what that promises and what it does not.

Its tests run in `workerd`, the runtime of Cloudflare, on one machine. **It has not been deployed to Cloudflare yet.**

MIT
