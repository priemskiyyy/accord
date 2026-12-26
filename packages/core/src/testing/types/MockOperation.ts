import type { AnswerOf } from "src/contract/types/AnswerOf";
import type { InputOf } from "src/contract/types/InputOf";
import type { MockEvery } from "src/testing/types/MockEvery";
import type { MockSaid } from "src/testing/types/MockSaid";

/** One operation of a mock. */
export type MockOperation<O> = {
  /**
   * From now on, it says this. A function decides from the input, and `null` is as usual.
   *
   * What the operation cannot say does not compile, and throws.
   */
  answer: (
    said: MockSaid<O> | ((input: InputOf<O>) => MockSaid<O> | null) | null,
    options?: {
      /** After so many times it is as usual again. */
      times?: number;
    },
  ) => void;
  /** There is this thing now, for every operation that knows it. It has to be an operation that answers with one of them. */
  put: (thing: AnswerOf<O>) => void;
  /** Lets everybody who asks wait, until you call what comes back. */
  hold: () => () => void;
  /** What was sent, as the server reads it. What it refuses is not in here. */
  asked: () => InputOf<O>[];
  /** One example of everything that it can say. A story for each of them is a loop. */
  every: () => MockEvery<O>;
};
