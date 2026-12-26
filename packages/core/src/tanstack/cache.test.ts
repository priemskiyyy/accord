import { QueryClient, QueryObserver } from "@tanstack/react-query";
import type { Ref } from "src/client";
import { anyone, query, request } from "src/index";
import { tanstack } from "src/tanstack";
import { createShared } from "src/tanstack/createShared";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const Note = z.object({ id: z.string(), text: z.string() });

/** It lies in another folder, and nobody has said `from`. So it is never asked again because of a write. */
const found: Ref = {
  path: "search.find",
  operation: query({
    input: z.object({}),
    output: z.array(Note),
    fails: [],
    needs: [anyone],
    holds: { thing: "note", as: "many", id: "id" },
  }),
};

const change: Ref = {
  path: "notes.change",
  operation: request({
    input: Note,
    output: Note,
    fails: [],
    needs: [anyone],
    holds: { thing: "note", as: "one", id: "id" },
    twice: "harmless",
    soon: (note) => note,
  }),
};

/** The real TanStack Query with one query on the screen. Each read is answered by hand. */
const open = async () => {
  const queries = new QueryClient();
  const cache = tanstack({ client: queries });
  const answers: ((notes: z.output<typeof Note>[]) => void)[] = [];

  const observer = new QueryObserver(queries, {
    ...createShared(found, "ada", "one", {}),
    queryFn: () =>
      new Promise<z.output<typeof Note>[]>((answer) => {
        answers.push(answer);
      }),
  });

  observer.subscribe(() => {});
  answers[0]?.([{ id: "1", text: "First" }]);
  await wait(1);

  return {
    queries,
    cache,
    answers,
    see: () => observer.getCurrentResult().data,
    refetch: () => observer.refetch(),
  };
};

describe("the cache", () => {
  test("shows a write of one thing beside a write of another", async () => {
    const { cache, see } = await open();

    const folder: Ref = {
      path: "folders.change",
      operation: {
        ...change.operation,
        holds: { thing: "folder", as: "one", id: "id" },
      },
    };

    const input = { id: "1", text: "New" };
    const end = cache.begin({ ref: change, who: "ada", input });

    // It has the same id, and is something else.
    cache.begin({ ref: folder, who: "ada", input: { id: "1", text: "B" } })({
      kind: "saved",
      value: { id: "1", text: "B" },
    });

    expect(see()).toEqual([input]);
    end({ kind: "refused" });
    expect(see()).toEqual([{ id: "1", text: "First" }]);
  });

  test("is no matter of the app when TanStack Query itself fails", async () => {
    const queries = new QueryClient();

    const fail = async () => {
      throw new Error("Oh");
    };

    const cache = tanstack({
      client: {
        getQueryCache: () => queries.getQueryCache(),
        cancelQueries: fail,
        invalidateQueries: fail,
        resetQueries: fail,
      },
    });

    // An unhandled rejection would break this test.
    cache.heard({ path: "notes.change", isGone: false });
    await wait(1);
  });

  test("shows a write of the same person and of nobody else", async () => {
    const { cache, see } = await open();
    const input = { id: "1", text: "New" };

    cache.begin({ ref: change, who: "bob", input })({
      kind: "saved",
      value: input,
    });

    expect(see()).toEqual([{ id: "1", text: "First" }]);

    cache.begin({ ref: change, who: "ada", input });

    expect(see()).toEqual([{ id: "1", text: "New" }]);
  });

  test("gives up a read of the same thing, also where nothing is asked again", async () => {
    const { cache, see, refetch, answers } = await open();
    const input = { id: "1", text: "New" };

    const asked = refetch();

    cache.begin({ ref: change, who: "ada", input })({
      kind: "saved",
      value: input,
    });

    // It began before the write, and so it knows nothing of it.
    answers[1]?.([{ id: "1", text: "First" }]);
    await wait(1);

    expect(see()).toEqual([{ id: "1", text: "New" }]);

    answers[2]?.([{ id: "1", text: "New" }]);
    await asked;

    expect(answers).toHaveLength(3);
    expect(see()).toEqual([{ id: "1", text: "New" }]);
  });

  test("keeps a thing away that is about to go, when an earlier word about it arrives late", async () => {
    const { cache, see } = await open();
    const id = "1";

    const remove: Ref = {
      path: "notes.remove",
      operation: request({
        input: Note.pick({ id: true }),
        output: Note.pick({ id: true }),
        fails: [],
        needs: [anyone],
        holds: { thing: "note", as: "gone", id: "id" },
        twice: "harmless",
        soon: (note) => note,
      }),
    };

    const end = cache.begin({ ref: remove, who: "ada", input: { id } });

    expect(see()).toEqual([]);

    // The new name was quicker, and the note is still about to go.
    cache.begin({ ref: change, who: "ada", input: { id, text: "New" } })({
      kind: "saved",
      value: { id, text: "New" },
    });
    expect(see()).toEqual([]);

    end({ kind: "refused" });
    expect(see()).toEqual([{ id, text: "New" }]);
  });

  test("a later write is the last word, also when it shows nothing early", async () => {
    const { cache, see } = await open();

    const slow = cache.begin({
      ref: change,
      who: "ada",
      input: { id: "1", text: "Slow" },
    });

    const late = { id: "1", text: "Late" };

    cache.begin({
      ref: { ...change, operation: { ...change.operation, soon: null } },
      who: "ada",
      input: late,
    })({ kind: "saved", value: late });

    expect(see()).toEqual([late]);
    slow({ kind: "refused" });
    expect(see()).toEqual([late]);
  });

  test("a read that lands in the meantime is what a refused write leaves behind", async () => {
    const { cache, see, refetch, answers } = await open();
    const input = { id: "1", text: "New" };
    const end = cache.begin({ ref: change, who: "ada", input });
    const asked = refetch();

    answers[1]?.([
      { id: "1", text: "Second" },
      { id: "2", text: "Another" },
    ]);
    await asked;

    expect(see()).toEqual([input, { id: "2", text: "Another" }]);

    end({ kind: "refused" });

    expect(see()).toEqual([
      { id: "1", text: "Second" },
      { id: "2", text: "Another" },
    ]);
  });

  test("listens to reads only as long as a write is on its way", async () => {
    const { cache, queries, see } = await open();
    const input = { id: "1", text: "New" };
    const all = queries.getQueryCache();

    // A cache without listeners, apart from those that a screen has.
    expect(all.hasListeners()).toBe(false);

    const first = cache.begin({ ref: change, who: "ada", input });
    const second = cache.begin({ ref: change, who: "ada", input });

    first({ kind: "lost" });
    expect(all.hasListeners()).toBe(true);
    second({ kind: "refused" });
    expect(all.hasListeners()).toBe(false);
    expect(see()).toEqual([{ id: "1", text: "First" }]);
  });

  test("leaves alone what is not of Accord", async () => {
    const { cache, queries } = await open();
    const input = { id: "1", text: "New" };

    queries.setQueryData(["mine"], [{ id: "1", text: "First" }]);

    const end = cache.begin({ ref: change, who: "ada", input });

    // It lands while a write is on its way.
    await queries.query({
      queryKey: ["mine"],
      queryFn: async () => [{ id: "1", text: "Second" }],
    });

    end({ kind: "saved", value: input });

    expect(queries.getQueryData(["mine"])).toEqual([
      { id: "1", text: "Second" },
    ]);
  });
});
