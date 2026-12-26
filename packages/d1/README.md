# Accord on D1

Keeps the answers of `once` and the counts of `limit` of [Accord](https://github.com/priemskiyyy/accord) in Cloudflare D1.

```ts only-types
import { d1, schema } from "@priemskiyyy/accord-d1";

// `env.DB` of a Worker.
export const createStore = (db: Parameters<typeof d1>[0]["db"]) => d1({ db });

// In a migration of yours.
console.log(schema);
```

The work gets `tx`. D1 has no transaction that stays open, so `tx` collects what you write, and it is sent as one batch together with the answer. [Storing](https://github.com/priemskiyyy/accord/blob/main/docs/storing.md#d1) has the rest.

Its tests run in `workerd`, the runtime of Cloudflare, on one machine. **It has not been deployed to Cloudflare yet.**

MIT
