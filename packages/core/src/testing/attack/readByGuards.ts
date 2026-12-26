import type { Guard } from "src/contract/types/Guard";
import { findLeaves } from "src/testing/attack/findLeaves";

/** The fields of an input that these guards look at before they let somebody through. */
export const readByGuards = (needs: Guard[], input: unknown) =>
  needs.flatMap(({ reads }) => {
    if (reads === null) {
      return [];
    }

    const part = reads.safeParse(input);

    return findLeaves(part.data).map(({ way }) => way.join("."));
  });
