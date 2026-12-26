import type { AnswerOf } from "src/contract/types/AnswerOf";
import type { GuardOf } from "src/contract/types/GuardOf";
import type { OwnFail } from "src/contract/types/OwnFail";

/**
 * Everything that an app can hear from an operation, and nothing else: its answer, its failures, the refusals of its guards, and the three ways to hear nothing of use.
 *
 * - `offline`: the network is gone.
 * - `broken`: the server has a mistake.
 * - `unknown`: the server is newer than the app, and says something that the app does not know.
 */
export type MockSaid<O> =
  | { status: "ok"; value: AnswerOf<O> }
  | OwnFail<O>
  | OwnFail<GuardOf<O>>
  | { status: "stopped"; why: "offline" | "broken" | "unknown" };
