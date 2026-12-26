import { isFields } from "src/contract/utils/isFields";
import { toList } from "src/contract/utils/toList";
import type { Told } from "src/tanstack/types/internal/Told";

type Fields = { [name: string]: unknown };

type Change = (thing: Fields) => Fields | null;

/** The very same list when nothing in it has changed, so that no screen is drawn again for nothing. */
const changeList = (
  list: unknown,
  change: (item: unknown) => unknown[],
): unknown => {
  const old = toList(list);
  const items = old.flatMap(change);

  if (
    items.length === old.length &&
    items.every((item, at) => item === old[at])
  ) {
    return list;
  }

  return items;
};

const changeField = (
  value: unknown,
  name: string,
  change: (field: unknown) => unknown,
): unknown => {
  if (!isFields(value)) {
    return value;
  }

  const field = change(value[name]);

  if (field === value[name]) {
    return value;
  }

  return { ...value, [name]: field };
};

/** Goes through everything that a query shows. A thing that is gone leaves its list. Its own page stays, because only the server can say what is there now. */
export const changeThings = (
  { holds, isPaged }: Told,
  data: unknown,
  change: Change,
): unknown => {
  const changeItem = (item: unknown) => {
    if (!isFields(item)) {
      return [item];
    }

    const changed = change(item);

    if (changed === null) {
      return [];
    }

    return [changed];
  };

  if (isPaged) {
    return changeField(data, "pages", (pages) =>
      changeList(pages, (page) => [
        changeField(page, "items", (items) => changeList(items, changeItem)),
      ]),
    );
  }

  if (holds?.as === "one") {
    return changeItem(data)[0] ?? data;
  }

  return changeList(data, changeItem);
};
