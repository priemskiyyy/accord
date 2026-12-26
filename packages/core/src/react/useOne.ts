import { useQuery } from "@tanstack/react-query";
import type { Ref } from "src/client/types/Ref";
import type { AnyQuery } from "src/contract/types/AnyQuery";
import type { AskOf } from "src/contract/types/AskOf";
import type { Operation } from "src/contract/types/Operation";
import type { Asked } from "src/react/types/Asked";
import { useAgain } from "src/react/useAgain";
import { useClient } from "src/react/useClient";
import { createOptions } from "src/tanstack/createOptions";
import { view } from "src/tanstack/view";

/**
 * What the hook of a query does. With `null` nothing is asked yet, and it stays `pending`: for an id that is not known at first.
 *
 * @example
 * ```tsx
 * const folder = useOne(foldersGet, id === undefined ? null : { id });
 * ```
 */
export function useOne<O extends AnyQuery>(
  ref: Ref<O>,
  input: AskOf<O> | null,
): Asked<O>;

export function useOne(ref: Ref<AnyQuery>, input: unknown) {
  const client = useClient();
  const isAsked = input !== null;

  const { data, error, refetch } = useQuery({
    ...createOptions(client, ref, input),
    enabled: isAsked,
  });

  const again = useAgain({ refetch, isAsked });

  return {
    ...view<Operation>({ data, error }),
    again,
  };
}
