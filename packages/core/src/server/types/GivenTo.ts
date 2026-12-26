import type { GuardOf } from "src/contract/types/GuardOf";
import type { Hint } from "src/contract/types/Hint";
import type { Flat } from "src/contract/types/internal/Flat";
import type { NameOf } from "src/contract/types/NameOf";
import type { GivesOf } from "src/server/types/GivesOf";
import type { Both } from "src/server/types/internal/Both";
import type { Nothing } from "src/server/types/internal/Nothing";

/** Everything that the guards of an operation give to its work. */
export type GivenTo<O> = O extends { needs: infer Needs }
  ? [Clash<Needs>] extends [never]
    ? Flat<Both<GivesOf<NameOf<GuardOf<O>>> | Nothing>>
    : Hint<`Two guards of this operation give "${Clash<Needs> & string}", and one of them would be lost`>
  : never;

/** The names that two guards give. */
type Clash<Needs, Seen = never> = Needs extends [infer Head, ...infer Rest]
  ? Extract<keyof GivesOf<NameOf<Head>>, Seen> extends never
    ? Clash<Rest, Seen | keyof GivesOf<NameOf<Head>>>
    : Extract<keyof GivesOf<NameOf<Head>>, Seen>
  : never;
