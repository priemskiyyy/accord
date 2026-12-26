import { forgetLaws } from "src/testing/store/forgetLaws";
import { limitLaws } from "src/testing/store/limitLaws";
import { onceLaws } from "src/testing/store/onceLaws";
import type { StoreSuite } from "src/testing/types/StoreSuite";

/**
 * The laws for every place where the answers of `once` and the counts of `limit` are. Whoever writes such a store calls this once.
 *
 * @example
 * ```ts
 * import { test } from "vitest";
 *
 * testStore({ test, create: async () => createHarness(await openDatabase()) });
 * ```
 */
export const testStore = <Tx>({
  test,
  create,
  canRollBack = true,
}: StoreSuite<Tx>) => {
  for (const { says, rollsBack = false, check } of [
    ...onceLaws,
    ...limitLaws,
    ...forgetLaws,
  ]) {
    if (rollsBack && !canRollBack) {
      continue;
    }

    test(says, async () => {
      const harness = await create();

      try {
        await check(harness);
      } finally {
        await harness.close?.();
      }
    });
  }
};
