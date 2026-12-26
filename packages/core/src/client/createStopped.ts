import type { Heard } from "src/client/types/internal/Heard";

/** Nobody knows what became of it. */
export const createStopped = (
  why: "offline" | "broken" | "unknown",
  code: unknown = null,
): Heard => ({
  said: {
    status: "stopped",
    why,
    code: typeof code === "string" ? code : null,
  },
  ending: { kind: "lost" },
});
