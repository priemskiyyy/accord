import type { Refused } from "src/client/types/Refused";
import type { GuardOf } from "src/contract/types/GuardOf";
import type { OwnFail } from "src/contract/types/OwnFail";

/** How the guards of an operation can refuse, without what the app answers in one place. */
export type RefusalOf<O> = Exclude<OwnFail<GuardOf<O>>, { status: Refused }>;
