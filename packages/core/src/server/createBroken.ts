import type { Answer } from "src/contract/types/Answer";
import type { Report } from "src/server/types/Report";

/** The answer when something is wrong here. The client hears a number, and `report` hears the reason. */
export const createBroken = (
  report: Report,
  error: unknown,
  operation: string,
): Answer => {
  try {
    return {
      http: 500,
      body: { status: "broken", code: report(error, { operation }) },
    };
  } catch {
    // Whoever writes it down has trouble as well, and the client still gets an answer.
    return { http: 500, body: { status: "broken", code: "not reported" } };
  }
};
