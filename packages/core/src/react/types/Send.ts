import type { Checked } from "src/client/types/Checked";
import type { RefusalOf } from "src/client/types/RefusalOf";
import type { Said } from "src/client/types/Said";
import type { AskOf } from "src/contract/types/AskOf";

/** Does one thing when it is called, and says what became of it. */
export type Send<O> = ((input: AskOf<O>) => Promise<Said<O>>) & {
  /** Why it would be refused now, as far as the app knows. So a button can say it before somebody presses it. */
  refusal: RefusalOf<O> | undefined;
  /** Looks at an input as the server will, and sends nothing. For a form. */
  check: (input: unknown) => Checked<O>;
  /** Whether one is on its way. */
  isSending: boolean;
};
