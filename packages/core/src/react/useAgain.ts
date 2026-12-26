import { useCallback } from "react";

/** Asks once more. Where nothing was asked yet, there is nothing to ask again. */
export const useAgain = ({
  refetch,
  isAsked,
}: {
  refetch: () => Promise<unknown>;
  isAsked: boolean;
}) =>
  useCallback(async () => {
    if (isAsked) {
      await refetch();
    }
  }, [isAsked, refetch]);
