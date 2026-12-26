import type { MockSaid } from "src/testing/types/MockSaid";

/** One example of everything that an operation can say, by its `status`. */
export type MockEvery<O> = {
  [Status in MockSaid<O>["status"]]: Extract<MockSaid<O>, { status: Status }>;
};
