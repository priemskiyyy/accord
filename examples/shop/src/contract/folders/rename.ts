import { request } from "@priemskiyyy/accord";
import { z } from "zod";
import { mine, signedIn } from "@/guards";
import { Folder, FolderId, Name } from "@/schemas";

export default request({
  input: z.object({ id: FolderId, name: Name }),
  output: Folder,
  fails: [],
  needs: [signedIn, mine],
  holds: { thing: "folder", as: "one", id: "id", version: "revision" },
  twice: "harmless",
  soon: ({ id, name }) => ({ id, name }),
});
