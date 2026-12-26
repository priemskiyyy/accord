import { query } from "@priemskiyyy/accord";
import { z } from "zod";
import { mine, signedIn } from "@/guards";
import { Folder, FolderId } from "@/schemas";

export default query({
  input: z.object({ id: FolderId }),
  output: Folder,
  fails: [],
  needs: [signedIn, mine],
  holds: { thing: "folder", as: "one", id: "id" },
});
