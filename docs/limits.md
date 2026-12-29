---
title: What it does not do
description: "The things that Accord cannot find, does not promise, or leaves out on purpose."
---

# What it does not do

Read this before you decide.

## What no tool here finds

- **A rule that is wrong.** `attack` sees that Bob gets what is Ada's. It cannot know that Ada should not have it either, because she has not paid. It says what it asked, and you say what is right.
- **A rule that is missing.** When nobody has written down that a folder has a limit, nobody misses it.
- **A member who may read, and must not write.** The neighbour in `attack` is a stranger. Write a test for everybody who has something in common with the owner.
- **Every race.** `stress` finds [two at the same moment](./testing.md#a-lost-update) when they meet while it runs, and when a `version` or your `check` shows it. A constraint in the database is still the only thing that makes it impossible.

## What is not promised

- **`once` begins with the request.** When the app is closed in the middle, and opened again, it makes a new key. `createKey` changes nothing about that, because it does not hear which write it is for.
- **`once` holds a transaction** while the work runs. For slow work, [write a job](./storing.md#for-slow-work).
- **On D1, `limit` may count a request twice**, when it has to begin again because somebody else was faster. Nobody gets in more often than allowed, but somebody may be sent away one too early.
- **`limit` counts in fixed windows.** With `60 per minute`, 60 may come at the end of one minute and 60 at the start of the next.
- **`offline` does not say whether a write happened.** Nobody can know that. Give the request `once`, and the client asks until it knows.
- **The lock has one release.** [Releases](./releases.md#one-release-back-and-not-two) says what follows from it.
- **`openapi.json` is for your tools.** It is made from the contract and is valid, and is not a promise to strangers.

## What is left out on purpose

- Writes that wait while the phone is offline, and are sent hours later. That needs rules for conflicts, and those are about your app.
- Sockets both ways. `changed` says that something is new, and the client asks.
- Many operations in one request.
- GET, REST paths, and other methods.
- A second way to say what a write changes, beside the folder and `from`.

## What has not been tried

[What was checked](./verification.md) says plainly what was run, and what was not.
