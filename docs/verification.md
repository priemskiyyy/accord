---
title: What was checked
description: "What was run, on what, and what was not run at all."
---

# What was checked

`pnpm check` runs everything on this page but where it says otherwise. All of it but the two phones ran in December 2026 on one Linux machine with four cores.

## Ran

| What                                              | How                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------- |
| Every package, from its tarball in an empty app   | Node 22, TypeScript 6.0 and 7.1, with and without `exactOptionalPropertyTypes`  |
| The client, the cache and the hooks               | the real TanStack Query and React 19, in jsdom and in Chromium                  |
| `examples/shop`                                   | built by Vite, in Chromium, against its real server over HTTP                   |
| `examples/expo`                                   | in the renderer of React Native under jest, against the same server             |
| The bundle of `examples/expo` for iOS and Android | Metro, and compiled by Hermes. Not a part of `pnpm check`, as it takes a minute |
| `examples/expo` on an iPhone and on a Galaxy      | once, by a script that pressed, see below                                       |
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

## On two phones

On 29 December 2026 `examples/expo` ran on an iPhone 12 Pro with iOS 18.3 and on a Samsung Galaxy A14 with Android 15, as release builds with Hermes. Only the address of the server was another one. The real server of the shop was behind a proxy that lost answers, held them back or did not answer. A script pressed, and no person did. Both phones did the same:

- **The key "done" pressed twice:** one request and one folder.
- **A folder was made, and the answer was lost:** the second try had the same key and got the same answer. There was one folder.
- **Deleted, and the answer was lost:** no error, and the folder was gone.
- **Renamed, and the answer was lost:** it ran twice, as `twice: "harmless"` says. The revision was 3 and not 2.
- **Nobody answered:** four tries within two seconds, and then "There is no connection." The list stayed, with the words that it is from before. With the server back, it was fresh as soon as the app was in front again.
- **The app was ended while the answer was on its way:** opened again, the folder was there once.
- **The server did the work and never answered:** each try ended after 30 seconds, and the next one had the same key. There was one folder after two minutes. The example has said "Sending." in the meantime only since then, and no phone has shown that yet.

Hermes has no `crypto.randomUUID` in these builds. So every key came from the time and from chance, which is the other way of the client.

## Did not run

- **A phone in real life.** Nobody has tried it over mobile data, with a locked screen, on an iPad, or on another version of iOS or Android than the two above.
- **Cloudflare itself.** The app and its D1 ran in `workerd` on one machine, and were never deployed. So nobody has seen the network between a Worker and its D1.
- **Any other pool than PgBouncer** between the store and PostgreSQL.
- **Five tests of the store behind PgBouncer.** Three set something when a connection starts, which it refuses. One changes a setting of the database, and one breaks a connection, and both are about connections that PgBouncer holds.
- **Firefox and Safari.**
- **Real users.** No app uses Accord yet.
