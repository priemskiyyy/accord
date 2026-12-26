import { createGate } from "src/store/createGate";
import { expect, test } from "vitest";

test("never lets more in than it says, however many wait and whatever breaks", async () => {
  const enter = createGate(3);
  let inside = 0;
  let most = 0;

  const all = await Promise.allSettled(
    Array.from({ length: 40 }, (_, at) =>
      enter(async () => {
        inside += 1;
        most = Math.max(most, inside);
        await new Promise((done) => {
          setTimeout(done, (at * 7) % 5);
        });
        inside -= 1;

        if (at % 4 === 0) {
          throw new Error("the work broke");
        }

        return at;
      }),
    ),
  );

  expect(most).toBe(3);
  expect(all.filter(({ status }) => status === "fulfilled")).toHaveLength(30);

  // Every place is free again, and there are no more of them than before.
  most = 0;
  await Promise.all(
    Array.from({ length: 10 }, () =>
      enter(async () => {
        inside += 1;
        most = Math.max(most, inside);
        await Promise.resolve();
        inside -= 1;
      }),
    ),
  );

  expect(most).toBe(3);
});
