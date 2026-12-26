---
title: What was checked
description: "What was run, on what, and what was not run at all."
---

# What was checked

`pnpm check` runs everything on this page but where it says otherwise. All of it ran in December 2026 on one Linux machine with four cores.

## Ran

| What                                              | How                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------- |
| Every package, from its tarball in an empty app   | Node 22, TypeScript 6.0 and 7.1, with and without `exactOptionalPropertyTypes`  |
| The client, the cache and the hooks               | the real TanStack Query and React 19, in jsdom and in Chromium                  |
| `examples/shop`                                   | built by Vite, in Chromium, against its real server over HTTP                   |
| `examples/expo`                                   | in the renderer of React Native under jest, against the same server             |
| The bundle of `examples/expo` for iOS and Android | Metro, and compiled by Hermes. Not a part of `pnpm check`, as it takes a minute |
| `once` and `limit` on PostgreSQL 16               | postgres.js 3 and 4, `pg`, Drizzle, Kysely, and the postgres.js store on Bun    |
| The same on 14, 15, 17, 18 and 19                 | once, by hand. Not a part of `pnpm check`                                       |
| Behind PgBouncer 1.22                             | once, by hand, in both modes. Five tests cannot pass there, see below           |
| A job of Relay in the `tx` of `once`              | once, by hand, with the real Relay, over seven clients and a driver             |
| The server and the client on Deno 2.9             | once, by hand, over its own HTTP server                                         |
| D1 in `workerd`, the runtime of Cloudflare        | the laws of a store on the D1 of Miniflare                                      |
| `/hono` on Hono 4.13 and 5                        | the same tests on both                                                          |
| An app that runs in `workerd` with `/hono` and D1 | `attack`, `stress`, and a client whose answer is lost                           |
| The Effect server on PostgreSQL                   | a client that goes away takes its transaction along                             |
| Two at the same moment                            | `stress` against a real PostgreSQL, with connections that are cut in the middle |
| Whatever happens at the same moment in the cache  | random stories, where every screen has to be right in the end                   |
| The lock                                          | random changes of a contract, where an old app tries what the lock says         |
| Every example on these pages                      | compiled, and run where it can run                                              |
| Mistakes that somebody planted                    | each has to be noticed twice. Not a part of `pnpm check`, as it takes a while   |

## Did not run

- **A real phone, or a simulator.** The bundle was compiled by Hermes, and Hermes has never run it.
- **Cloudflare itself.** The app and its D1 ran in `workerd` on one machine, and were never deployed. So nobody has seen the network between a Worker and its D1.
- **Any other pool than PgBouncer** between the store and PostgreSQL.
- **Five tests of the store behind PgBouncer.** Three set something when a connection starts, which it refuses. One changes a setting of the database, and one breaks a connection, and both are about connections that PgBouncer holds.
- **Firefox and Safari.**
- **Real users.** No app uses Accord yet.
