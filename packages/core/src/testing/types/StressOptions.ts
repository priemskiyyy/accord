import type { PathOf } from "src/contract/types/PathOf";
import type { Seconds } from "src/guards/types/Seconds";
import type { AttackOptions } from "src/testing/types/AttackOptions";
import type { World } from "src/testing/types/World";

/** What `stress` has to know. It takes everything that `attack` takes, so the two can share it. */
export type StressOptions<T, Person> = AttackOptions<T, Person> & {
  /** How many devices ask at the same time. Half of them are Ada's and half are Bob's. Without it, 8. */
  devices?: number;
  /** How many questions each device asks. Without it, 50. */
  turns?: number;
  /** Goes on for so long, however many questions that are. `turns` says nothing then. */
  lasts?: Seconds;
  /** How often the network loses a question, and how often an answer: 0.1 is one in ten. Without it, 0.05. */
  loss?: number;
  /** The same seed asks the same questions. In which order they arrive is up to the server. */
  seed?: number;
  /** After this time without an answer, there is none. Without it, 30 seconds. */
  patience?: Seconds;
  /** The operations that take away things without naming them, such as one that empties a bin. When they are asked, nobody can know what has to be there at the end. */
  forgets?: PathOf<T>[];
  /** Looks at the world when everybody is done, and says what is wrong in it. Here is the place for a rule of your own, such as that nobody has more than five folders. */
  check?: (world: World<Person>) => Promise<string[]> | string[];
};
