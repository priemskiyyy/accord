import type { Effect } from "effect";
import type { EffectGuards } from "src/effect/types/EffectGuards";
import type { EffectWork } from "src/effect/types/EffectWork";
import type { Report } from "src/server/types/Report";
import type { Saved } from "src/server/types/Saved";

/** What `serve()` is told beside the contract. */
export type EffectServeOptions<T, Needed> = {
  /** The server's half of every guard. */
  guards: EffectGuards<T, Needed>;
  /** The work of every operation. */
  work: EffectWork<T, Needed>;
  /** Gets the reason of every answer that is `broken`, and gives it a number. Without it, both go to the console. A request that somebody has stopped is none. */
  report?: Report;
  /** Runs after a write that is saved, also when it was saved before and is only heard again. The answer waits for it. When it breaks, that is reported, and the write stays saved. */
  changed?: (saved: Saved<T>) => Effect.Effect<void, never, Needed>;
};
