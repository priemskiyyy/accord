import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { Holds } from "src/contract/types/Holds";
import type { Kind } from "src/contract/types/Kind";
import type { Schema } from "src/contract/types/Schema";

/** One thing that an app can ask of the server. */
export type Operation<
  K extends Kind = Kind,
  Input extends Schema = Schema,
  Output extends Schema = Schema,
  Fails extends Failure[] = Failure[],
  Needs extends Guard[] = Guard[],
  Paged extends boolean = boolean,
> = {
  kind: K;
  input: Input;
  output: Output;
  /** The failures of its own. Those of its guards come beside them. */
  fails: Fails;
  /** The guards, from the outside to the inside. */
  needs: Needs;
  /** The other folders that a query is made of. */
  from: string[];
  holds: Holds | null;
  /** Whether somebody said that being sent twice does no harm. */
  twice: "harmless" | null;
  /** Whether it is a long list that comes a part at a time. */
  isPaged: Paged;
  /** What is shown before the server has answered. It gets an input that was checked. */
  soon: ((input: unknown) => object) | null;
};
