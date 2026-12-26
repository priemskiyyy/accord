import { createRefusal } from "src/store/createRefusal";
import { expect, test } from "vitest";

const call = (target: unknown, name: string, ...values: unknown[]) => {
  if (typeof target !== "function") {
    throw new Error("It takes no call.");
  }

  const method: unknown = Reflect.get(target, name);

  if (typeof method !== "function") {
    throw new Error(`It has no ${name}.`);
  }

  const answer: unknown = Reflect.apply(method, target, values);

  return answer;
};

test("takes every name and call, and fails when somebody waits, in each way to wait", async () => {
  const refusal = createRefusal("It is over.");
  const said: unknown[] = [];
  const hear = (value: unknown) => said.push(value);

  const question = call(call(refusal, "insert", "rows"), "values", {});

  await expect(Promise.resolve(question)).rejects.toThrow("It is over.");
  await call(question, "then", undefined, hear);
  await call(question, "catch", hear);
  await expect(
    call(question, "finally", () => {
      hear("done");
    }),
  ).rejects.toThrow("It is over.");

  expect(said).toEqual([
    new Error("It is over."),
    new Error("It is over."),
    "done",
  ]);
});
