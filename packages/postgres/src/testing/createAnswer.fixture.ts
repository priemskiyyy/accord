import type { Answer } from "@priemskiyyy/accord";

export const createAnswer = (value: unknown): Answer => ({
  http: 200,
  body: { status: "ok", value },
});
