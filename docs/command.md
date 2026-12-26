---
title: The command
description: "accord generate, dev, check, release, attack and stress, and where everything stands."
---

# The command

```sh
npm install --save-dev @priemskiyyy/accord-cli
```

It needs Node 22.18 or newer, and reads your TypeScript as it is.

| Command                    | What it does                                                                     | Exits with 1                         |
| -------------------------- | -------------------------------------------------------------------------------- | ------------------------------------ |
| `accord generate`          | writes the tree, the hooks, `openapi.json` and `API.md` from the contract folder | never                                |
| `accord dev`               | does the same after every change, until you stop it                              | never                                |
| `accord check [--json]`    | says what is old, and what breaks an app that people have                        | when there is something to do        |
| `accord release [--force]` | moves the [lock](./releases.md)                                                  | when something would break           |
| `accord attack [--json]`   | [asks](./testing.md#attack) as a stranger, a neighbour and a bad network         | when something is wrong              |
| `accord stress [--json]`   | [asks](./testing.md#stress) with many devices at the same moment                 | when something is wrong, or too slow |

Every command exits with 2 when it could not find out, such as when a file does not load.

## Where everything is

All commands have to agree on it, so it stands in your `package.json`. All of it may be left out. This is what it is then:

```json
{
  "accord": {
    "contract": "src/contract",
    "out": "src/api",
    "lock": "accord.lock.json",
    "trial": "accord.trial.ts",
    "ending": "",
    "hooks": true,
    "alias": {}
  }
}
```

- `ending` is what an import ends with: `""` for a bundler, `".js"` or `".ts"` for others.
- `hooks: false` writes none, for a contract without React.
- `alias` are the short names that your imports use: `{ "@/": "src/" }`.
- `title` is the name in `openapi.json` and `API.md`. Without it, that is the one of the package.

## What it writes

- `api.ts`: all operations as one tree, and `type Api`.
- `hooks/`: one file for each operation, so that a page loads only what it uses.
- `openapi.json`: OpenAPI 3.1, for tools that read it.
- `API.md`: the same for people. In a review, it shows what the change of a contract means.

Every file says that it was made. One that does not say so is never written over, and one whose operation is gone is taken away.

## Measured

A contract of 300 operations takes 0.7 seconds to read and compare, and 4.7 seconds to compile with its server and its hooks on TypeScript 6.0, or 1.1 seconds on 7.1. That is the same in three runs on one computer with four cores, and yours is another one.
