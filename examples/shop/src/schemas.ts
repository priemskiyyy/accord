import { open } from "@priemskiyyy/accord";
import { z } from "zod";

export const FolderId = z.string().startsWith("folder_");

export const Name = z.string().trim().min(1).max(40);

export const Folder = z.object({
  id: FolderId,
  name: z.string(),
  revision: z.int(),
});

export const Quote = z.object({
  id: z.string(),
  text: z.string(),
  mood: open(["calm", "brave"]),
});
