import type { Invalid } from "src/client/types/Invalid";
import type { RefusalOf } from "src/client/types/RefusalOf";
import type { Refused } from "src/client/types/Refused";
import type { Stopped } from "src/client/types/Stopped";
import type { OutputOf } from "src/contract/types/OutputOf";
import type { OwnFail } from "src/contract/types/OwnFail";

/** Everything that an app can hear from an operation. There is nothing else, and nothing is thrown. */
export type Said<O> =
  | { status: "ok"; value: OutputOf<O> }
  | Exclude<OwnFail<O>, { status: Refused }>
  | RefusalOf<O>
  | Invalid<O>
  | Stopped;
