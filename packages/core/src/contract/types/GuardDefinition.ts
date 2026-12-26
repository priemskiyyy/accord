import type { Failure } from "src/contract/types/Failure";
import type { Hint } from "src/contract/types/Hint";
import type { Kind } from "src/contract/types/Kind";
import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import type { Schema } from "src/contract/types/Schema";

/** What `guard()` is told beside the name. */
export type GuardDefinition<
  Takes extends Schema | null,
  Fails extends Failure[],
  Sends extends ObjectSchema | null,
  Reads extends ObjectSchema | null,
  After extends string,
  Follows extends string,
  Only extends Kind,
  Door extends boolean,
> = {
  /** Its options. The guard is a function then, as `plan("pro")` is. */
  takes?: Takes;
  /** How it refuses. */
  fails?: Fails;
  /** What the client adds to every request of an operation with this guard. */
  sends?: Sends;
  /** The part of the input that it needs. An operation without it does not compile. */
  reads?: Reads &
    ([Door] extends [true]
      ? Hint<"A door comes before the input, or a stranger could learn something from it. Use `anyone`, and this guard after it">
      : unknown);
  /** The guards that have to stand before it. It gets what they give. */
  after?: { name: After }[];
  /** The guards that have to stand before it when the operation has them. */
  follows?: { name: Follows }[];
  /** Only for a read, or only for a write. */
  only?: Only;
  /** Decides who comes in. Every operation begins with one, or with `anyone`. */
  isDoor?: Door;
};
