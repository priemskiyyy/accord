import type { Answer } from "src/contract/types/Answer";

export const createOk = (value: unknown): Answer => ({
  http: 200,
  body: { status: "ok", value },
});
