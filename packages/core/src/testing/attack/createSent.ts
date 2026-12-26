import type { Guard } from "src/contract/types/Guard";

/** What goes with a request for its guards. The key of `once` is new each time, and the rest is what an app of today sends. */
export const createSent = (
  needs: Guard[],
  sends: { [guard: string]: unknown },
  key: string,
) =>
  Object.fromEntries(
    needs.flatMap((guard): [string, unknown][] => {
      if (guard.sends === null) {
        return [];
      }

      if (guard.name === "once") {
        return [[guard.name, { key }]];
      }

      return [[guard.name, sends[guard.name]]];
    }),
  );
