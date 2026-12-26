import type { Failure } from "src/contract/types/Failure";
import type { Kind } from "src/contract/types/Kind";
import type { Schema } from "src/contract/types/Schema";

/** Stands before the work and decides whether it may begin. The contract says what a guard is, and the server says how it decides. */
export type Guard<
  Name extends string = string,
  Options = unknown,
  Fails extends Failure[] = Failure[],
  Sends extends Schema | null = Schema | null,
  Reads extends Schema | null = Schema | null,
  After extends string = string,
  Follows extends string = string,
  Only extends Kind = Kind,
  Door extends boolean = boolean,
> = {
  name: Name;
  /** What this operation asks of it, such as `"pro"` in `plan("pro")`. */
  options: Options;
  /** How it refuses. */
  fails: Fails;
  /** What the client adds to every request. */
  sends: Sends;
  /** The part of the input that it needs. */
  reads: Reads;
  /** The guards that have to stand before it. */
  after: After[];
  /** The guards that have to stand before it when the operation has them. */
  follows: Follows[];
  /** The kind of operation that it is for, or `null` for both. */
  only: Only | null;
  /** Whether it decides who comes in. */
  isDoor: Door;
};
