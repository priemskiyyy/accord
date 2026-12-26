import type { Every } from "src/contract/types/Every";
import type { GuardOf } from "src/contract/types/GuardOf";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";
import type { PathOf } from "src/contract/types/PathOf";
import type { Schema } from "src/contract/types/Schema";
import type { Force } from "src/testing/types/Force";
import type { Samples } from "src/testing/types/Samples";
import type { World } from "src/testing/types/World";

/** What `attack` has to know that is not in the contract. */
export type AttackOptions<T, Person> = {
  /**
   * Makes a new world, the same one every time. Only one is open at a time, so it may empty a real database first. With `force`, one guard refuses: hand your guards through `refuseWith`. Whoever cannot do that, as the server runs somewhere else, gives `null` then.
   *
   * When both stand inside of the call, write `create` before `samples` and say which world it makes: `async (force): Promise<World<Person>> => ...`. TypeScript reads from the top, and learns there who the people are.
   */
  create: (
    force: Force | null,
  ) => Promise<World<Person> | null> | World<Person> | null;
  /** One example of each input, made for the one who asks. */
  samples: Samples<T, Person>;
  /** The operations whose things belong to everybody. Nobody is a neighbour there. */
  shared?: PathOf<T>[];
  /** Only these operations, while you repair one. */
  only?: PathOf<T>[];
} & SendsOption<SendingGuard<GuardOf<Every<T>>>>;

/** The key of `once` is made by the attack itself. */
type SendingGuard<One> = One extends { name: infer Name; sends: Schema }
  ? Name extends "once"
    ? never
    : One
  : never;

type SendsOption<One> = [One] extends [never]
  ? { sends?: { [guard: string]: never } }
  : {
      /** What an app of today sends for each guard that wants something. */
      sends: {
        [
          Each in One as Each extends { name: infer Name extends string }
            ? Name
            : never
        ]: Each extends { sends: infer Sends extends Schema }
          ? OutputOfSchema<Sends>
          : never;
      };
    };
