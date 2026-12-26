import { Effect } from "effect";
import { goOn } from "src/effect/goOn";
import type { Place } from "src/effect/types/internal/Place";
import type { RuntimeEffectHandler } from "src/effect/types/internal/RuntimeEffectHandler";
import { Failed } from "src/server/Failed";
import type { RuntimeHandler } from "src/server/types/internal/RuntimeHandler";
import { Worked } from "src/server/Worked";

/** Makes work that is an effect into work that the server knows. */
export const toHandler =
  (handle: RuntimeEffectHandler): RuntimeHandler<Place> =>
  (input, _, place) =>
    goOn(
      place,
      Effect.match(handle(input), {
        onFailure: (reason): unknown => new Failed(reason),
        onSuccess: (value) => new Worked(value),
      }),
    );
