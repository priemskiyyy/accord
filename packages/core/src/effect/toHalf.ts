import { Context, Effect } from "effect";
import type { Answer } from "src/contract/types/Answer";
import { goOn } from "src/effect/goOn";
import { goOut } from "src/effect/goOut";
import { toService } from "src/effect/toService";
import type { Place } from "src/effect/types/internal/Place";
import type { RuntimeEffectHalf } from "src/effect/types/internal/RuntimeEffectHalf";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";
import type { RuntimeHalf } from "src/server/types/internal/RuntimeHalf";

/** Makes the half of a guard that is an effect into one that the server knows. A failure is a refusal there, and what the guard gives is a service for all that comes after. */
export const toHalf =
  (name: string, half: RuntimeEffectHalf): RuntimeHalf<Place> =>
  (told, next, place) => {
    const service = toService<string, RuntimeGives>(name);

    const goWith =
      (go: (gives: RuntimeGives, inside: Place) => Promise<Answer>) =>
      (gives: RuntimeGives) =>
        goOut(({ context, signal }) =>
          go(gives, { signal, context: Context.add(context, service, gives) }),
        );

    return goOn(
      place,
      Effect.catch(
        half(
          told,
          Object.assign(goWith(next), {
            anew: goWith(next.anew),
            replay: next.replay,
          }),
        ),
        (refusal) => Effect.succeed(refusal),
      ),
    );
  };
