import type { Invalid } from "src/client/types/Invalid";
import type { InputOf } from "src/contract/types/InputOf";

/** What came of looking at an input before anything is sent. */
export type Checked<O> = { status: "ok"; value: InputOf<O> } | Invalid<O>;
