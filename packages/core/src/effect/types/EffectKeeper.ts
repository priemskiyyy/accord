import type { Effect } from "effect";
import type { EffectNext } from "src/effect/types/EffectNext";
import type { once } from "src/guards/once";
import type { Rate } from "src/guards/types/Rate";
import type { Answered } from "src/server/types/Answered";
import type { GuardInput } from "src/server/types/GuardInput";
import type { Nothing } from "src/server/types/internal/Nothing";

type OnceSends = ReturnType<typeof once>["sends"];

/** The server's half of `once` and of `limit`, as effects. */
export type EffectKeeper<Tx, Needed> = {
  once: (
    told: GuardInput<null, OnceSends, null>,
    next: EffectNext<{ tx: Tx }>,
  ) => Effect.Effect<
    Answered,
    { status: "underWay" } | { status: "keyReused" },
    Needed
  >;
  limit: (
    told: GuardInput<Rate, null, null>,
    next: EffectNext<Nothing>,
  ) => Effect.Effect<Answered, { status: "limited"; until: string }, Needed>;
};
