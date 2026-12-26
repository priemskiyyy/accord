import type { AllGuards } from "src/client/types/AllGuards";
import type { InputOfSchema } from "src/contract/types/InputOfSchema";
import type { NameOf } from "src/contract/types/NameOf";
import type { OwnFail } from "src/contract/types/OwnFail";

/**
 * The client's half of the guards.
 *
 * - `send` is what a guard hears from every request, such as how old the app is. A guard that wants to hear something needs it. The key of `once` comes by itself.
 * - `ask` says whether the guard would refuse, as far as the app knows. So a button can say why it does nothing, before anything is sent.
 */
export type ClientGuards<T> = HalvesOf<AllGuards<T>>;

type HalvesOf<Guards> = {
  [Name in SenderOf<Guards>]: {
    send: () =>
      SentTo<Named<Guards, Name>> | Promise<SentTo<Named<Guards, Name>>>;
    ask?: Ask<Named<Guards, Name>>;
  };
} & {
  [Name in Exclude<NameOf<Guards>, SenderOf<Guards> | "anyone" | "once">]?: {
    ask?: Ask<Named<Guards, Name>>;
  };
};

type Named<Guards, Name> = Extract<Guards, { name: Name }>;

/** The guards that want to hear something of the app. */
type SenderOf<Guards> = Guards extends {
  name: infer Name extends string;
  sends: infer Sends;
}
  ? Sends extends null
    ? never
    : Exclude<Name, "once">
  : never;

type SentTo<One> = One extends { sends: infer Sends }
  ? InputOfSchema<Sends>
  : never;

type Ask<One> = (
  options: One extends { options: infer Options } ? Options : never,
) => OwnFail<One> | undefined;
