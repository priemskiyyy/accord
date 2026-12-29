# Changelog

[RELEASING.md](RELEASING.md) has the steps.

## Unreleased

- `once` takes any text of up to 255 letters as its key, and not only a UUID. The key still belongs to one person and one operation. **A half of `once` that you wrote yourself** may get such a text in `sent.key` now.
- `createClient` takes `createKey`, for keys of your own. Release the server first: one with 0.1.0 answers `invalid` to a key that is no UUID.
- `accord check` says `look` once for each request with `once`, because it cannot compare the new key with the old one. Every key of an old app still fits. `accord release` ends that.
- `accord-postgres` with the client of Bun needs Bun 1.5.0 or newer: a query that the work builds inside of the transaction and sends after its end is still saved on Bun 1.4.2.

## @priemskiyyy/accord 0.1.0 - 2026-12-28

- The contract: `query`, `request`, `pages`, `guard`, `failure`, `open`, and the guards `once`, `limit`, `version` and `within`.
- The server, over Hono on every platform, and the same one for Effect.
- The client, its cache on TanStack Query, and the hooks for React and React Native.
- `attack`, `stress`, a trial for the command, a mock of the whole API, and the laws of a store.

## @priemskiyyy/accord-postgres 0.1.0 - 2026-12-28

- `once` and `limit` on PostgreSQL, with postgres.js, Bun, `pg`, Drizzle, Kysely, or a driver of your own.

## @priemskiyyy/accord-d1 0.1.0 - Unreleased

- `once` and `limit` on Cloudflare D1, without a package beside Accord. The work writes with `tx.run` and `tx.check`, and `D1Tx` is their type. Its tests run in `workerd`, and it has not been deployed yet.

## @priemskiyyy/accord-cli 0.1.0 - 2026-12-28

- `accord generate`, `dev`, `check`, `release`, `attack` and `stress`.
