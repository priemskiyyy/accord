import type { Answer } from "src/contract/types/Answer";
import type { PlacedNext } from "src/server/types/internal/PlacedNext";
import type { RuntimeTold } from "src/server/types/internal/RuntimeTold";
import { toFields } from "src/testing/mock/toFields";
import type { MockPlace } from "src/testing/mock/types/MockPlace";

/** `once` without a store: an answer whose key comes again is said again. So a write that a bad network sends twice is done once here too. */
export const createOnce = () => {
  const kept = new Map<string, Promise<Answer>>();

  return {
    run: async (
      { operation, sent }: RuntimeTold,
      next: PlacedNext<MockPlace>,
      place: MockPlace,
    ) => {
      const key = JSON.stringify([operation, toFields(sent)["key"]]);
      const before = kept.get(key);

      const answer = async () => {
        try {
          // The first one may still be at work.
          const first = await before;

          if (first?.http === 200) {
            return next.replay(first.body["value"]);
          }

          return await next({}, place);
        } catch (error) {
          kept.delete(key);
          throw error;
        }
      };

      const mine = answer();

      kept.set(key, mine);

      return mine;
    },
    reset: () => {
      kept.clear();
    },
  };
};
