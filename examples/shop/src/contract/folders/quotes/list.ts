import { pages } from "@priemskiyyy/accord";
import { z } from "zod";
import { mine, signedIn } from "@/guards";
import { FolderId, Quote } from "@/schemas";

export default pages({
  input: z.object({ id: FolderId }),
  item: Quote,
  fails: [],
  needs: [signedIn, mine],
  holds: { thing: "quote", as: "many", id: "id" },
});
