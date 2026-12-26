import type { Ref } from "src/client/types/Ref";
import type { SharedOptions } from "src/tanstack/types/internal/SharedOptions";

export const createShared = (
  { path, operation: { from, holds, isPaged } }: Ref,
  who: string | null,
  as: "one" | "pages",
  input: unknown,
): SharedOptions => ({
  // Whoever asks is a part of it, so that nobody ever sees what somebody else has left there.
  queryKey: ["accord", who, path, as, input],
  meta: { accord: { form: 1, who, path, from, holds, isPaged } },
  retry: false,
  networkMode: "always",
  refetchOnReconnect: true,
  refetchOnMount: true,
  placeholderData: () => undefined,
  throwOnError: false,
});
