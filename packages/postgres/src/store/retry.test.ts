import { retry } from "src/store/retry";
import { expect, test } from "vitest";

const crossed = Object.assign(new Error("could not serialize access"), {
  code: "40001",
});

const createAsk = (errors: Error[]) => {
  let asked = 0;

  return {
    ask: async () => {
      const error = errors[asked];

      asked += 1;

      if (error !== undefined) {
        throw error;
      }

      return asked;
    },
    count: () => asked,
  };
};

test("two that have met ask again until both are through", async () => {
  expect(await retry(createAsk([crossed, crossed]).ask)).toBe(3);
});

test("anything else is said at once", async () => {
  const { ask, count } = createAsk([crossed, new Error("no connection")]);

  await expect(retry(ask)).rejects.toThrow("no connection");
  expect(count()).toBe(2);
});

test("somebody who always meets another one gives up at last", async () => {
  const { ask, count } = createAsk(Array.from({ length: 200 }, () => crossed));

  await expect(retry(ask)).rejects.toBe(crossed);
  expect(count()).toBe(100);
});
