import type { Guards } from "src/server/types/Guards";
import type { Report } from "src/server/types/Report";
import type { Saved } from "src/server/types/Saved";
import type { Work } from "src/server/types/Work";

/** What `serve()` is told beside the contract. */
export type ServeOptions<T> = {
  /** The server's half of every guard. */
  guards: Guards<T>;
  /** The work of every operation. */
  work: Work<T>;
  /** Gets the reason of every answer that is `broken`, and gives it a number. Without it, both go to the console. */
  report?: Report;
  /** Runs after a write that is saved, also when it was saved before and is only heard again. The answer waits for it. When it fails, that is reported, and the write stays saved. */
  changed?: (saved: Saved<T>) => Promise<void> | void;
};
