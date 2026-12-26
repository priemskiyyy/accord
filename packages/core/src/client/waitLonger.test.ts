import { waitLonger } from "src/client/waitLonger";
import { expect, test, vi } from "vitest";

test("waits longer each time, and never as long as another app", async () => {
  vi.useFakeTimers();

  const wait = vi.spyOn(globalThis, "setTimeout");
  const random = vi.spyOn(Math, "random").mockReturnValue(0.5);

  const waiting = [waitLonger(0), waitLonger(2)];

  random.mockReturnValue(0.1);
  waiting.push(waitLonger(2));

  expect(wait.mock.calls.map(([, long]) => long)).toEqual([150, 600, 120]);

  await vi.runAllTimersAsync();
  await Promise.all(waiting);
  vi.useRealTimers();
});
