import type { Holds } from "src/contract/types/Holds";
import { findThings } from "src/contract/utils/findThings";
import { isNewer } from "src/contract/utils/isNewer";
import { changeThings } from "src/tanstack/changeThings";
import type { Told } from "src/tanstack/types/internal/Told";

type Fields = { [name: string]: unknown };

/** Only the fields that are shown already. A list that shows two of them would have a third one until it is asked again. */
const layFields = (shown: Fields, fields: Fields) => {
  const names = Object.keys(shown).filter(
    (name) => fields[name] !== undefined && fields[name] !== shown[name],
  );

  if (names.length === 0) {
    return shown;
  }

  return {
    ...shown,
    ...Object.fromEntries(names.map((name) => [name, fields[name]])),
  };
};

/** Lays what a write says over what a query shows, wherever it is the same thing, and never something older over something newer. */
export const lay = (
  told: Told & { holds: Holds },
  data: unknown,
  { holds, value }: { holds: Holds; value: unknown },
) => {
  const things = findThings({ holds }, value);

  return changeThings(told, data, (shown) => {
    const thing = things.find(({ id }) => id === shown[told.holds.id]);

    if (thing === undefined) {
      return shown;
    }

    if (holds.as === "gone") {
      return null;
    }

    if (
      holds.version !== undefined &&
      isNewer(
        shown[told.holds.version ?? holds.version],
        thing.fields[holds.version],
      )
    ) {
      return shown;
    }

    return layFields(shown, thing.fields);
  });
};
