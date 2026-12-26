import { failure, request } from "@priemskiyyy/accord";
import { z } from "zod";
import { limit, once, signedIn } from "@/guards";
import { Folder, Name } from "@/schemas";

export default request({
  input: z.object({ name: Name }),
  output: Folder,
  fails: [failure("folderLimit", 409, z.object({ most: z.int() }))],
  needs: [signedIn, once, limit("60 per minute")],
  holds: { thing: "folder", as: "one", id: "id" },
});
