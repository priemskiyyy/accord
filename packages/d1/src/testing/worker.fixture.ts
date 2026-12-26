import { hono } from "@priemskiyyy/accord/hono";
import type { D1 } from "@priemskiyyy/d1";
import { createShelf } from "src/testing/createShelf.fixture";

/** The app of the shelf, as it stands on Cloudflare. The test makes the tables. */
export const worker = {
  fetch: async (request: Request, { DB }: { DB: D1 }) => {
    const { serve } = await createShelf(DB, () => {}, { isChecked: true })(
      null,
    );

    return hono(serve).fetch(request);
  },
};
