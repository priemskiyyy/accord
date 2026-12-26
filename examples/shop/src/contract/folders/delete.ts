import { request } from "@priemskiyyy/accord";
import { z } from "zod";
import { mine, once, signedIn } from "@/guards";
import { FolderId } from "@/schemas";

export default request({
  input: z.object({ id: FolderId }),
  output: z.object({ id: FolderId }),
  fails: [],
  // The key comes first: when an answer is lost and the app asks again, the folder is gone already.
  needs: [signedIn, once, mine],
  holds: { thing: "folder", as: "gone", id: "id" },
});
