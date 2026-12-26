import { query } from "@priemskiyyy/accord";
import { z } from "zod";
import { signedIn, version, within } from "@/guards";
import { Folder } from "@/schemas";

export default query({
  input: z.object({}),
  output: z.array(Folder),
  fails: [],
  needs: [signedIn, version, within("5s")],
  holds: { thing: "folder", as: "many", id: "id" },
});
