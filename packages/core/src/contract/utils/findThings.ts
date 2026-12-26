import type { Operation } from "src/contract/types/Operation";
import { isFields } from "src/contract/utils/isFields";
import { toList } from "src/contract/utils/toList";

const findMany = (value: unknown) => {
  if (isFields(value)) {
    return toList(value["items"]);
  }

  return toList(value);
};

/** The things that an answer holds, as `holds` says it, each with its id. */
export const findThings = (
  { holds }: Pick<Operation, "holds">,
  value: unknown,
) => {
  if (holds === null) {
    return [];
  }

  const all = holds.as === "many" ? findMany(value) : [value];

  return all.flatMap((fields) => {
    if (!isFields(fields)) {
      return [];
    }

    return [{ id: fields[holds.id], fields }];
  });
};
