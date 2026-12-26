import { closeConnection } from "src/drizzle/closeConnection";
import { expect, test, vi } from "vitest";

test("closes a connection from a pool, and leaves everything else alone", () => {
  const end = vi.fn();
  const release = vi.fn();

  for (const transaction of [
    null,
    {},
    { session: {} },
    { session: { client: { end } } },
    { session: { client: { release } } },
  ]) {
    closeConnection(transaction);
  }

  expect(end).not.toHaveBeenCalled();

  closeConnection({ session: { client: { end, release } } });

  expect(end).toHaveBeenCalledTimes(1);
});
