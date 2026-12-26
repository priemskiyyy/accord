import type { Ending } from "src/client/types/Ending";
import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";

/** What the app hears, and what the cache has to know. */
export type Heard = { said: RuntimeSaid; ending: Ending };
