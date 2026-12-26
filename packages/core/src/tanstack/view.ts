import type { Operation } from "src/contract/types/Operation";
import type { OutputOf } from "src/contract/types/OutputOf";
import { readRefusal } from "src/tanstack/readRefusal";
import type { Shown } from "src/tanstack/types/Shown";

/**
 * What a screen matches, out of the result of any framework that TanStack Query is made for. The hooks for React do this by themselves.
 *
 * What was shown stays when the server had no answer for this moment, and says that it may be old. A real refusal comes before it.
 *
 * @example
 * ```ts
 * const folders = computed(() => view<typeof foldersList.operation>(query));
 * ```
 */
export function view<O extends Operation, Value = OutputOf<O>>(result: {
  data: Value | undefined;
  error: unknown;
}): Shown<O, Value>;

export function view({ data, error }: { data: unknown; error: unknown }) {
  const refusal = readRefusal(error);

  if (data !== undefined && refusal?.isPassing !== false) {
    return { status: "ok", value: data, isOld: refusal !== null };
  }

  return refusal?.said ?? { status: "pending" };
}
