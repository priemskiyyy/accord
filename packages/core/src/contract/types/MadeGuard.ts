import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { Kind } from "src/contract/types/Kind";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";
import type { Schema } from "src/contract/types/Schema";

/** A guard, or the function that makes one from its options. */
export type MadeGuard<
  Name extends string,
  Takes extends Schema | null,
  Fails extends Failure[],
  Sends extends Schema | null,
  Reads extends Schema | null,
  After extends string,
  Follows extends string,
  Only extends Kind,
  Door extends boolean,
> = [Takes] extends [Schema]
  ? <const Options extends OutputOfSchema<Takes>>(
      options: Options,
    ) => Guard<Name, Options, Fails, Sends, Reads, After, Follows, Only, Door>
  : Guard<Name, null, Fails, Sends, Reads, After, Follows, Only, Door>;
