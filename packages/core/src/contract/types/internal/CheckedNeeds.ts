import type { Guard } from "src/contract/types/Guard";
import type { Hint } from "src/contract/types/Hint";
import type { Kind } from "src/contract/types/Kind";

/** Refuses guards that would not do what they look like: without a door, in the wrong order, for the wrong kind, or with nothing to read. */
export type CheckedNeeds<Needs, K extends Kind, Input> = Needs extends [
  infer Door extends Guard,
  ...Guard[],
]
  ? Door["isDoor"] extends true
    ? CheckedOrder<Needs, K, Input>
    : Hint<`Say who may come in first: a door, or \`anyone\`. "${Door["name"]}" is none`>
  : Hint<"Say who may come in first: a door, or `anyone`">;

type CheckedOrder<
  Needs,
  K extends Kind,
  Input,
  Seen extends string = never,
> = Needs extends [infer Head extends Guard, ...infer Rest extends Guard[]]
  ? Head["name"] extends Seen
    ? Hint<`"${Head["name"]}" stands here twice`>
    : [Exclude<Head["after"][number], Seen>] extends [never]
      ? [Extract<Rest[number]["name"], Head["follows"][number]>] extends [never]
        ? K extends NonNullable<Head["only"]>
          ? Input extends ReadBy<Head>
            ? CheckedOrder<Rest, K, Input, Seen | Head["name"]>
            : Hint<`The input lacks what "${Head["name"]}" reads`>
          : Hint<`"${Head["name"]}" is not for a ${K}`>
        : Hint<`"${Head["name"]}" comes too early. It follows "${Extract<Rest[number]["name"], Head["follows"][number]>}"`>
      : Hint<`"${Head["name"]}" needs "${Exclude<Head["after"][number], Seen>}" before it`>
  : unknown;

/** A guard without `reads` is content with everything. */
type ReadBy<One extends Guard> = One["reads"] extends {
  _zod: { output: infer Read };
}
  ? Read
  : unknown;
