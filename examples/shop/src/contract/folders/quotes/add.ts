import { request } from "@priemskiyyy/accord";
import { z } from "zod";
import { mine, once, signedIn } from "@/guards";
import { FolderId, Quote } from "@/schemas";

export default request({
  input: z.object({ id: FolderId, text: z.string().min(1).max(200) }),
  output: Quote,
  fails: [],
  needs: [signedIn, mine, once],
});
