import type { AllGuards } from "src/client/types/AllGuards";
import type { Refused } from "src/client/types/Refused";
import type { Every } from "src/contract/types/Every";
import type { Hint } from "src/contract/types/Hint";
import type { OwnFail } from "src/contract/types/OwnFail";

/** What the app does about the refusals of `interface Register`, whichever operation it was. */
export type RefusedAnswers<T> = {
  [Code in Refused]: Answer<Extract<AllFails<T>, { status: Code }>, Code>;
};

type AllFails<T> = OwnFail<Every<T>> | OwnFail<AllGuards<T>>;

type Answer<Fail, Code extends string> = [Fail] extends [never]
  ? Hint<`Nothing in this contract says "${Code}". Take it out of \`interface Register\``>
  : (said: Fail) => Promise<void> | void;
