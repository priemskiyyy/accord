# Changelog

[RELEASING.md](RELEASING.md) has the steps.

## @priemskiyyy/accord 0.3.0 - 2026-12-31

- **Breaking:** a time is a `Duration` of [Noon](https://github.com/priemskiyyy/noon) and no longer only whole seconds. `within("500ms")` and `patience: "2m"` work now, and every `"5s"` stays as it is. An app and a server with 0.2.0 and 0.3.0 fit each other.
  - The type `Seconds` in `@priemskiyyy/accord/guards` is gone. Write `Duration`, which the same entry exports.
  - `parseSeconds` in `@priemskiyyy/accord/tools` is `parseDuration`.
- More than 24 days is an error, because a timer cannot wait that long. `"30000000s"` was taken before, and the wait was over at once.

## @priemskiyyy/accord-cli 0.3.0 - 2026-12-31

- `accord stress` takes any duration for `--lasts` and `--patience`, such as `--lasts=5m`. It asks for Accord 0.3.

## @priemskiyyy/accord-postgres 0.3.0 - 2026-12-31

- `patience` takes any duration, such as `"500ms"`. It asks for Accord 0.3.

## @priemskiyyy/accord-d1 0.3.0 - 2026-12-31

- No code changed. It asks for Accord 0.3.

## @priemskiyyy/accord 0.2.0 - 2026-12-30

**Release your server before any app that uses `createKey`.** A server with 0.1.0 answers `invalid` to a key that is no UUID. An app without `createKey` sends a UUID as before, so it fits both, and so does every app with 0.1.0.

- `once` takes any text of up to 255 letters as its key, and not only a UUID. The key still belongs to one person and one operation. **Breaking for a half of `once` that you wrote yourself:** it may get such a text in `sent.key` now, so a column of the type `uuid` has to become `text`.
- `createClient` takes `createKey`, for keys of your own.

## @priemskiyyy/accord-d1 0.2.0 - 2026-12-30

The first version on npm.

- `once` and `limit` on Cloudflare D1, without a package beside Accord. The work writes with `tx.run` and `tx.check`, and `D1Tx` is their type. Its tests run in `workerd`, and it has not been deployed yet.

## @priemskiyyy/accord-cli 0.2.0 - 2026-12-30

- `accord check` says `look` once for each request with `once`, because it cannot compare the new key with the old one. Every key of an old app still fits. `accord release` ends that.

## @priemskiyyy/accord-postgres 0.2.0 - 2026-12-30

No code changed. It asks for Accord 0.2.

- The docs say that the client of Bun needs Bun 1.5.0 or newer: a query that the work builds inside of the transaction and sends after its end is still saved on Bun 1.4.2.

## @priemskiyyy/accord 0.1.0 - 2026-12-28

- The contract: `query`, `request`, `pages`, `guard`, `failure`, `open`, and the guards `once`, `limit`, `version` and `within`.
- The server, over Hono on every platform, and the same one for Effect.
- The client, its cache on TanStack Query, and the hooks for React and React Native.
- `attack`, `stress`, a trial for the command, a mock of the whole API, and the laws of a store.

## @priemskiyyy/accord-postgres 0.1.0 - 2026-12-28

- `once` and `limit` on PostgreSQL, with postgres.js, Bun, `pg`, Drizzle, Kysely, or a driver of your own.

## @priemskiyyy/accord-cli 0.1.0 - 2026-12-28

- `accord generate`, `dev`, `check`, `release`, `attack` and `stress`.
