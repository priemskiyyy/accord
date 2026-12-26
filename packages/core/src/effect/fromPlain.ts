import { Effect } from "effect";
import { goOn } from "src/effect/goOn";
import { goOut } from "src/effect/goOut";
import type { EffectNext } from "src/effect/types/EffectNext";
import type { Answered } from "src/server/types/Answered";
import type { Next } from "src/server/types/Next";

const isAnswered = (said: Answered | { status: string }): said is Answered =>
  "http" in said;

/** Makes the half of a guard that knows nothing of Effect into an effect. What comes after it has everything that its fiber has, and is stopped with it. */
export const fromPlain =
  <Told, Gives, Refusal extends { status: string }>(
    half: (told: Told, next: Next<Gives>) => Promise<Answered | Refusal>,
  ) =>
  (told: Told, next: EffectNext<Gives>): Effect.Effect<Answered, Refusal> =>
    Effect.flatMap(
      goOut((place) =>
        half(
          told,
          Object.assign((gives: Gives) => goOn(place, next(gives)), {
            anew: (gives: Gives) => goOn(place, next.anew(gives)),
            replay: next.replay,
          }),
        ),
      ),
      (said) => {
        if (isAnswered(said)) {
          return Effect.succeed(said);
        }

        return Effect.fail(said);
      },
    );
