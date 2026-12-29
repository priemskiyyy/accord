import { hono } from "@priemskiyyy/accord/hono";
import { createShelf } from "src/testing/createShelf.fixture";
import type { D1 } from "src/types/D1";

/** The app of the shelf, as it stands on Cloudflare. The test makes the tables. */
export const worker = {
  fetch: async (request: Request, { DB }: { DB: D1 }) => {
    const { serve } = await createShelf(DB, () => {}, { isChecked: true })(
      null,
    );

    return hono(serve).fetch(request);
  },
};
