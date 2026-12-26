# Contributing

Use Node 22.18, 24.11 or 26 and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile`, then `pnpm check` before you submit a change, and read its output.

The tests of the PostgreSQL store need a server. They take the one in `DATABASE_URL`, and start one of their own when that is empty and PostgreSQL is installed. Never point it at a database that matters: the tests make tables and delete them.

## Layout

| Folder                        | Holds                                                                   |
| ----------------------------- | ----------------------------------------------------------------------- |
| `packages/core/src/contract`  | operations, guards, what a write touches, and everything that reads Zod |
| `packages/core/src/server`    | the order of the guards, what may leave, `keep`                         |
| `packages/core/src/hono`      | HTTP                                                                    |
| `packages/core/src/effect`    | the same server for effects                                             |
| `packages/core/src/client`    | asking, and asking again                                                |
| `packages/core/src/tanstack`  | the cache                                                               |
| `packages/core/src/react`     | the hooks                                                               |
| `packages/core/src/testing`   | `attack`, `stress`, the mock, the laws of a store                       |
| `packages/core/src/contracts` | what must not compile, by topic                                         |
| `packages/cli`                | the command, and the lock                                               |
| `packages/postgres`           | the store on PostgreSQL, with four drivers                              |
| `packages/d1`                 | the store on D1                                                         |
| `examples/shop`               | an app with a server. The docs build on it                              |
| `examples/expo`               | the same app on a phone                                                 |
| `scripts`                     | the checks of the repository                                            |
| `docs`                        | the site                                                                |
| `tools/typescript-7`          | the second compiler                                                     |
| `tools/d1`                    | stands for `@priemskiyyy/d1` until that exists                          |
| `vendor`                      | siblings that npm does not have yet, packed                             |

Imports inside a package start with `src/`. Package roots list their exports one by one, and no other file re-exports anything. The core stays free of ts-pattern and of Effect's `Match`: only `src/effect` imports Effect, only `src/react` and `src/tanstack` import React and TanStack Query, and only `src/contract/zod` and `src/guards` import Zod.

## The checks

`pnpm check` runs all of them but the last two. Each one also runs alone, after `pnpm build`: the packages read the types of each other from there.

| Command                | Fails when                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint:typescript` | something does not compile, on TypeScript 6 or 7                                                                      |
| `pnpm lint:eslint`     | the style is broken. Every message names the alternative                                                              |
| `pnpm test:lint`       | a lint rule that was chosen here stopped working                                                                      |
| `pnpm lint:words`      | an em dash, an emoji or a generated-by line got in                                                                    |
| `pnpm lint:prettier`   | a file is not formatted. `pnpm format` does it                                                                        |
| `pnpm test:contracts`  | a mistake compiles, is refused for another reason, or gets another message than the one on record                     |
| `pnpm test:any`        | a name, a written type or the answer of a function is `any`, also if nobody wrote it there                            |
| `pnpm test:coverage`   | a test fails, or a line or a branch has none                                                                          |
| `pnpm test:browser`    | the client, the cache or the hooks do something else in Chromium                                                      |
| `pnpm test:bun`        | the PostgreSQL store does something else on Bun                                                                       |
| `pnpm test:command`    | the built command misses a break or a hole in a copy of the shop                                                      |
| `pnpm test:shop`       | the built shop does not work in Chromium, with its real server                                                        |
| `pnpm test:phone`      | the shop does not work in the renderer of React Native                                                                |
| `pnpm verify:snippets` | an example of a README or a page does not compile, or does not run                                                    |
| `pnpm test:package`    | a package cannot be built, packed, installed and used, shows an `any`, or grew too large                              |
| `pnpm verify:release`  | the versions, the ranges between the packages and the changelog do not fit together. See [RELEASING.md](RELEASING.md) |
| `pnpm build:docs`      | a link or a heading behind it is dead, on a page or in a README                                                       |
| `pnpm test:metro`      | Metro cannot bundle the phone app, or Hermes cannot compile it. It takes a minute                                     |
| `pnpm test:mutation`   | no check notices a mistake of `scripts/mutants` twice, and is green without it. It takes a while                      |

## Code

ESLint enforces every rule that it can check, and `pnpm test:lint` proves each one that was chosen here. Change a rule and its probe together. What it cannot check:

- One line of comment, and only for what is not obvious. A public export has one or two sentences that explain it, and an `@example`.
- What can happen on a normal day is an answer with a `status`. Wrong options throw at the start of the app.
- Where a typed tree meets the code that walks it, an overload is the border. There is no assertion.
- **Open an issue before you change a public name or type.**

## Tests

Write the test for a rule first, and watch it fail once. Then plant the mistake it is for in `scripts/mutants`. A check that was never seen failing proves nothing.

A contract is a `@ts-expect-error` with a reason, on the line above the mistake. Let only one thing be wrong in it. After a change, run `pnpm test:contracts --update` and **read** the difference in `contracts.messages.txt`. It is what somebody will read at night.

## Words

Short sentences, plain words. No em dashes, no emojis, no generated-by lines, in code, documentation and commit messages. Say plainly what was not verified.
