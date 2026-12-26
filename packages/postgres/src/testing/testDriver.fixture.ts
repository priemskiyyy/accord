import assert from "node:assert/strict";
import { testStore } from "@priemskiyyy/accord/testing";
import { createAnswer } from "src/testing/createAnswer.fixture";
import type { TestClient } from "src/testing/TestClient.fixture";
import { wait } from "src/testing/wait.fixture";

/** What Vitest and Bun have in common. */
type Runner = {
  test: (name: string, run: () => Promise<void>) => unknown;
  beforeAll: (run: () => Promise<void>) => unknown;
  afterAll: (run: () => Promise<void>) => unknown;
};

const DAY = 86_400_000;

/** Runs everything that a store has to keep over this client: the laws for every store, and what goes wrong with a PostgreSQL. */
export const testDriver = <Tx>({
  runner: { test, beforeAll, afterAll },
  connect,
}: {
  runner: Runner;
  /** With so many connections, or as many as it likes. */
  connect: (max?: number) => Promise<TestClient<Tx>>;
}) => {
  const opened: TestClient<Tx>[] = [];

  const open = async (max?: number) => {
    const client = await connect(max);

    opened.push(client);
    await client.ask("truncate accord_once, accord_limits, rows");

    return client;
  };

  const getClient = async (server: 0 | 1 = 0) => opened[server] ?? open();

  const write = async (client: TestClient<Tx>, tx: Tx, text: string) => {
    await client.askIn(tx, `insert into rows (text) values ('${text}')`);
  };

  const readRows = async (client: TestClient<Tx>) => {
    const rows = await client.ask("select text from rows order by text");

    return rows.map((row) => {
      assert("text" in row && typeof row.text === "string");

      return row.text;
    });
  };

  beforeAll(async () => {
    await open();
    await open();
  });

  afterAll(async () => {
    await Promise.all(opened.map(async (client) => client.close()));
  });

  testStore({
    test,
    create: async () => {
      const client = await getClient();

      await client.ask("truncate accord_once, accord_limits, rows");

      return {
        store: client.open(),
        other: (await getClient(1)).open(),
        write: (tx, text) => write(client, tx, text),
        written: () => readRows(client),
      };
    },
  });

  test("work that breaks on a lost connection leaves nothing, and the key is free", async () => {
    const client = await open();
    const store = client.open();

    await assert.rejects(
      store.once({ key: "a", input: "1" }, async (tx) => {
        await write(client, tx, "half");
        await client.ask(
          "select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and state = 'idle in transaction'",
        );
        await write(client, tx, "more");

        return createAnswer(1);
      }),
    );

    assert.deepEqual(await readRows(client), []);
    assert.deepEqual(
      await store.once({ key: "a", input: "1" }, async (tx) => {
        await write(client, tx, "row");

        return createAnswer(2);
      }),
      { status: "done", answer: createAnswer(2) },
    );
    assert.deepEqual(await readRows(client), ["row"]);
  });

  test("work that goes on after its connection was lost writes nothing any more", async () => {
    const client = await open(2);
    const store = client.open();
    const said: string[] = [];

    const lost = store.once({ key: "a", input: "1" }, async (tx) => {
      await write(client, tx, "half");
      await client.ask(
        "select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and state = 'idle in transaction'",
      );
      // The client has given the transaction up by then, and may have a new connection in its place.
      await wait(150);

      const [late] = await Promise.allSettled([write(client, tx, "late")]);

      said.push(late.status);

      return createAnswer(1);
    });

    const others = wait(60).then(() =>
      Promise.all(
        ["b", "c"].map((key) =>
          store.once({ key, input: "1" }, async (tx) => {
            await write(client, tx, key);
            await wait(200);

            return createAnswer(key);
          }),
        ),
      ),
    );

    await assert.rejects(lost);
    await others;
    await wait(50);

    assert.deepEqual(said, ["rejected"]);
    assert.deepEqual(await readRows(client), ["b", "c"]);
  });

  test("many at the same moment leave a connection for the limit", async () => {
    const client = await open(3);
    const store = client.open();

    const all = await Promise.all(
      Array.from({ length: 12 }, (_, at) =>
        store.once({ key: `${at}`, input: "" }, async () => {
          await wait(2);

          // As a guard does it that follows `once`.
          const until = await store.limit({ name: "x", most: 5, long: DAY });

          return createAnswer(until === null);
        }),
      ),
    );

    assert.equal(
      all.filter(
        (one) => one.status === "done" && one.answer.body["value"] === true,
      ).length,
      5,
    );
  });

  test("whoever waits too long hears that it is under way", async () => {
    const client = await open();
    const store = client.open({ patience: "1s" });
    const answer = createAnswer("first");

    const go = () =>
      store.once({ key: "a", input: "1" }, async (tx) => {
        await write(client, tx, "row");
        await wait(1_500);

        return answer;
      });

    const first = go();

    await wait(50);

    assert.deepEqual(await go(), { status: "underWay" });
    assert.deepEqual(await first, { status: "done", answer });
    assert.deepEqual(await go(), { status: "again", answer });
    assert.deepEqual(await readRows(client), ["row"]);
  });

  for (const { end, answer } of [
    {
      end: "was taken back",
      answer: { http: 503, body: { status: "tookTooLong" } },
    },
    { end: "is saved", answer: createAnswer(1) },
  ]) {
    test(`work that goes on after it ${end} writes nothing any more`, async () => {
      const client = await open(2);
      const store = client.open();
      const late: Promise<PromiseSettledResult<unknown>[]>[] = [];

      // As the work behind `within` does it: the client has heard `tookTooLong`, and nobody has stopped the work.
      const goOn = async (tx: Tx) => {
        const ask = client.begin(tx, "half late");

        await wait(150);

        return Promise.allSettled([
          write(client, tx, "late"),
          (async () => ask())(),
        ]);
      };

      await store.once({ key: "a", input: "1" }, async (tx) => {
        late.push(goOn(tx));
        await wait(1);

        return answer;
      });

      // Others have the connections by then, and nothing may get into what they save.
      await Promise.all(
        ["b", "c"].map((key) =>
          store.once({ key, input: "1" }, async (tx) => {
            await write(client, tx, key);
            await wait(300);

            return createAnswer(key);
          }),
        ),
      );

      assert.deepEqual(await readRows(client), ["b", "c"]);

      const ends = (await Promise.all(late)).flat();

      assert.deepEqual(
        ends.map(({ status }) => status),
        ["rejected", "rejected"],
      );
    });
  }

  for (const end of ["commit", "rollback"]) {
    test(`work that writes \`${end}\` itself is told, whatever it answers`, async () => {
      const client = await open();
      const store = client.open();

      for (const answer of [
        createAnswer(1),
        { http: 409, body: { status: "full" } },
      ]) {
        await client.ask("truncate accord_once, rows");
        await assert.rejects(
          store.once({ key: "a", input: "1" }, async (tx) => {
            await write(client, tx, "row");
            await client.askIn(tx, end);

            return answer;
          }),
          /somebody has ended this transaction|UNSAFE_TRANSACTION/i,
        );
      }
    });
  }

  test("a refusal after a question that failed is heard", async () => {
    const client = await open();
    const store = client.open();
    const answer = { http: 409, body: { status: "nameTaken" } };

    assert.deepEqual(
      await store.once({ key: "a", input: "1" }, async (tx) => {
        await assert.rejects(async () => client.askIn(tx, "select 1 / 0"));

        return answer;
      }),
      { status: "done", answer },
    );
  });

  test("a question that failed, and that the work has caught, saves nothing", async () => {
    const client = await open();
    const store = client.open();

    await assert.rejects(
      store.once({ key: "a", input: "1" }, async (tx) => {
        await write(client, tx, "half");

        // An app that goes on as if nothing had happened. PostgreSQL does not.
        await assert.rejects(async () => client.askIn(tx, "select 1 / 0"));

        return createAnswer(1);
      }),
    );

    assert.deepEqual(await readRows(client), []);
  });
};
