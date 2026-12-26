import type { Guard } from "src/contract/types/Guard";
import type { Operation } from "src/contract/types/Operation";
import type { Schema } from "src/contract/types/Schema";
import { findFields } from "src/contract/zod/findFields";

const listFields = (schema: Schema | null) =>
  findFields(schema)
    .map(({ name }) => name)
    .sort();

/** What a half has to know of its guard, apart from what each operation asks of it. */
const describeGuard = ({ fails, reads, sends }: Guard) =>
  JSON.stringify([
    fails.map(({ code, status }) => `${code} ${status}`).sort(),
    listFields(reads),
    listFields(sends),
  ]);

/** The server writes one half for each name. So two guards that share a name, and refuse or read in other ways, are a mistake that nobody would see. */
export const findNamesakes = (operations: [string, Operation][]) => {
  const known = new Map<string, { path: string; text: string }>();

  for (const [path, { needs }] of operations) {
    for (const guard of needs) {
      const text = describeGuard(guard);
      // `plan("pro")` and `plan("free")` are one guard, that is asked for two things.
      const place = JSON.stringify([guard.name, guard.options]);
      const other = known.get(place);

      if (other !== undefined && other.text !== text) {
        throw new Error(
          `Accord: "${other.path}" and "${path}" have two guards with the name "${guard.name}" that are not the same. One half would answer for both, so give them two names.`,
        );
      }

      known.set(place, { path, text });
    }
  }
};
