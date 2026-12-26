import { runLocked } from "src/store/runLocked";
import { wait } from "src/testing/wait.fixture";
import { expect, test } from "vitest";

/** A client whose connection breaks while the work goes on. It writes down what it hears of the work, because it would say `commit` or `rollback` on whatever connection it has then. */
const createLost = () => {
  const heard: string[] = [];
  const tx = { ask: async () => "answer" };

  return {
    heard,
    tx,
    driver: {
      query: async () => [],
      transaction: async (run: (own: typeof tx) => Promise<void>) => {
        run(tx).then(
          () => heard.push("done"),
          () => heard.push("failed"),
        );

        await wait(5);

        throw new Error("Connection terminated");
      },
    },
  };
};

test.each([
  ["done", async () => "saved"],
  [
    "an error",
    async () => {
      throw new Error("no");
    },
  ],
])(
  "a client that gave up never hears that the work ended with %s",
  async (_, end) => {
    const { driver, heard } = createLost();

    const given = runLocked(driver, async (own, doWork) => {
      await doWork(own, async () => {
        await wait(20);

        return end();
      });
    });

    await expect(given).rejects.toThrow("Connection terminated");
    await wait(40);

    expect(heard).toEqual([]);
  },
);

test("the work that goes on can ask nothing any more", async () => {
  const { driver } = createLost();
  const said: unknown[] = [];

  const given = runLocked(driver, async (own, doWork) => {
    await doWork(own, async (tx) => {
      said.push(await tx.ask());
      await wait(20);

      try {
        said.push(await tx.ask());
      } catch (error) {
        said.push(error);
      }
    });
  });

  await expect(given).rejects.toThrow("Connection terminated");
  await wait(40);

  expect(said).toEqual(["answer", expect.any(Error)]);
});

test("what the work has left behind can ask nothing while the transaction is being saved", async () => {
  const said: unknown[] = [];
  const behind: Promise<void>[] = [];

  const slow = {
    query: async () => [],
    transaction: async (
      run: (own: { ask: () => Promise<string> }) => Promise<void>,
    ) => {
      await run({ ask: async () => "answer" });
      // It says `commit`, and waits for the database.
      await wait(20);
    },
  };

  const leaveBehind = async (tx: { ask: () => Promise<string> }) => {
    await wait(5);

    try {
      said.push(await tx.ask());
    } catch (error) {
      said.push(error);
    }
  };

  await runLocked(slow, async (own, doWork) => {
    await doWork(own, async (tx) => {
      behind.push(leaveBehind(tx));
    });
  });

  await Promise.all(behind);

  expect(said).toEqual([expect.any(Error)]);
});
