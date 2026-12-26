import { failure, guard, request } from "@priemskiyyy/accord";
import {
  given,
  keep,
  refuse,
  serve,
  toPromise,
} from "@priemskiyyy/accord/effect";
import * as guards from "@priemskiyyy/accord/guards";
import { Effect } from "effect";
import postgresjs from "postgres";
import { postgres } from "src/postgres";
import "src/testing/gives.fixture";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { afterAll, expect, test } from "vitest";
import { z } from "zod";

const sql = postgresjs(await openDatabase("effect"), {
  max: 3,
  onnotice: () => {},
});

afterAll(async () => {
  await sql.end();
});

const signedIn = guard("signedIn", {
  isDoor: true,
  fails: [failure("signedOut", 401)],
});

const once = guards.once({ after: [signedIn] });

const Row = z.object({ text: z.string() });

const api = {
  rows: {
    add: request({
      input: Row,
      output: Row,
      fails: [failure("tooMany", 409)],
      needs: [signedIn, once],
    }),
  },
};

/** The server of an app that writes a row first, and then does whatever `then` says. */
const createApp = (then: Effect.Effect<void, { status: "tooMany" }>) => {
  const reported: unknown[] = [];

  const server = serve(api, {
    report: (error) => {
      reported.push(error);

      return "e1";
    },
    guards: {
      signedIn: (_, next) => next({ user: { id: "ada" } }),
      ...keep({
        store: postgres({ sql }),
        who: Effect.map(given(signedIn), ({ user }) => user.id),
      }),
    },
    work: {
      rows: {
        add: Effect.fnUntraced(function* ({ text }) {
          const { tx } = yield* given(once);

          yield* Effect.promise(async () => {
            await tx`insert into rows (text) values (${text})`;
          });
          yield* then;

          return { text };
        }),
      },
    },
  });

  const send = toPromise(server);
  const key = crypto.randomUUID();

  const add = async (text: string, options: { signal?: AbortSignal } = {}) => {
    const { body } = await send("rows.add", {
      headers: new Headers(),
      body: { text },
      sent: { once: { key } },
      ...options,
    });

    return body;
  };

  return { add, reported };
};

const count = async (text: string) => {
  const rows = await sql`select 1 from rows where text = ${text}`;

  return rows.length;
};

test("work that is an effect is done once, also when six ask at the same moment", async () => {
  const { add } = createApp(Effect.void);
  const all = Array.from({ length: 6 }, () => add("good"));

  for (const body of await Promise.all(all)) {
    expect(body).toEqual({ status: "ok", value: { text: "good" } });
  }

  expect(await count("good")).toBe(1);
});

test("a refusal of an effect leaves nothing", async () => {
  const { add, reported } = createApp(refuse({ status: "tooMany" }));

  expect(await add("refused")).toEqual({ status: "tooMany" });
  expect(await count("refused")).toBe(0);
  expect(reported).toEqual([]);
});

test("a client that goes away takes its row along, and the connection is free again", async () => {
  // More of them than there are connections.
  for (const text of ["one", "two", "three", "four"]) {
    const gone = new AbortController();
    const counted: number[] = [];

    const { add, reported } = createApp(
      Effect.andThen(
        Effect.promise(async () => {
          counted.push(await count(text));
          gone.abort();
        }),
        Effect.never,
      ),
    );

    expect(await add(text, { signal: gone.signal })).toEqual({
      status: "broken",
      code: "stopped",
    });
    expect(await count(text)).toBe(0);

    // It had begun, and nobody else saw it before it was saved.
    expect(counted).toEqual([0]);
    expect(reported).toEqual([]);
  }
});
