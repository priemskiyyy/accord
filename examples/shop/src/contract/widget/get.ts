import { query } from "@priemskiyyy/accord";
import { z } from "zod";
import { signedIn } from "@/guards";

export default query({
  input: z.object({}),
  output: z.object({ folders: z.int(), quotes: z.int() }),
  fails: [],
  needs: [signedIn],
  from: ["folders"],
});
