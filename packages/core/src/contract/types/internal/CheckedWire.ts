import type { Hint } from "src/contract/types/Hint";
import type { InputOfSchema } from "src/contract/types/InputOfSchema";
import type { Json } from "src/contract/types/internal/Json";
import type { Written } from "src/contract/types/internal/Written";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";

/** Both sides read every value with the same schema: whoever sends it, and whoever gets it. So a schema has to take what it gives. */
export type CheckedWire<One> =
  unknown extends OutputOfSchema<One>
    ? unknown
    : IsWritten<OutputOfSchema<One>> extends true
      ? OutputOfSchema<One> extends InputOfSchema<One>
        ? unknown
        : Hint<"Both sides read this, and the second one could not read what the first one made of it. Keep what is sent, and change it where you use it">
      : Hint<"This would not arrive as it was sent. JSON has no Date, Map, Set or bigint: use z.iso.datetime(), z.array() or z.string(), and z.json() for whatever comes, also in z.object({}).catchall(z.json())">;

/** Nearly everything is `Json` at once, and the way through all of the fields is only for the rest. */
type IsWritten<Value> = Value extends Json
  ? true
  : [Value] extends [Written<Value>]
    ? true
    : false;
