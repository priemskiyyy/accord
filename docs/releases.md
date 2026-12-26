---
title: Releases
description: "How an app that people already have goes on working: the lock, what breaks it, and what to do then."
---

# Releases

A website is new for everybody on the same day. An app on a phone is not: some people have the one of last year. Accord writes down what they expect, and stops you before you break it.

## The lock

```sh
npx accord release
```

Run this when an app goes to the store. It writes `accord.lock.json`: the shape of every input, output and failure, and what each guard wants to hear. Put it into git.

From then on, `npx accord check` compares the contract with it. It belongs into your CI:

```
$ npx accord check
breaks  folders.create  an old app sends {"name":""}, and `name` is refused
look    folders.rename  can fail with `planNeeded`, which an old app does not know. It hears `stopped`
```

It exits with 1 for a `breaks`, and shows a value that an old app would send or hear. Each field is judged alone: for the fields beside it there may be no example.

It exits with 0 for a `look`, and somebody has to read it. There are two kinds:

- A new failure breaks nothing, and you should have thought about it.
- Two rules could not be compared, such as two patterns, or a `refine` that was not there before. Accord does not know whether an old app is refused, and says so.

## What breaks, and what does not

| Change                                                    | An old app                               |
| --------------------------------------------------------- | ---------------------------------------- |
| a new operation                                           | does not know it, and goes on            |
| a new field in an output                                  | does not see it, and goes on             |
| a new field in an input that may be left out              | goes on                                  |
| a new field in an input that has to be there              | **breaks**: it does not send it          |
| a field that is gone from an output, or may be empty now  | **breaks**: it reads it                  |
| a stricter input, such as a shorter name                  | **breaks**: it sends the longer one      |
| a looser output, such as a longer name                    | **breaks**, when its schema refuses that |
| a new value of `open([...])` in an output                 | reads it as `unknown`, and goes on       |
| a new value of `z.enum([...])` in an output               | **breaks**: it cannot read the answer    |
| a new failure                                             | hears `stopped` with `why: "unknown"`    |
| a new guard that wants to hear something                  | **breaks**: it does not send it          |
| a request that has lost `once` or `twice: "harmless"`     | **breaks**: it still sends it again      |
| a new `refine`, `trim` before a check, or another pattern | nobody can say: `look`                   |
| an operation that is gone, or has another name            | **breaks**                               |

`accord check` knows all of these, and the finer ones: numbers and their steps, lengths, formats, unions and tuples.

Two things it does not see:

- What a function knows from outside. The lock has the text of a `refine`, and `LIMIT` in it is only a word. Behind `superRefine`, it does not even see the text.
- How many `limit` lets in. A smaller number refuses an old app sooner, with a failure that it knows.

## When it has to break

Add a new operation beside the old one, and let the new app use that. The old one stays until nobody asks for it any more.

When that is not possible, `version` refuses the apps that are too old, with words that the app shows. Then move the lock over the break:

```sh
npx accord release --force
```

## One release back, and not two

The lock has the last release, and no older one. A field that release 2 took away and release 3 brings back with another type is no break against release 2, and is one for whoever still has release 1. So do not give an old name to something new.
