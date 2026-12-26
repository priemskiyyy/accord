import { findLeaves } from "src/testing/attack/findLeaves";
import { isMoment } from "src/testing/attack/isMoment";
import { toField } from "src/testing/attack/toField";

/** A count that grows is a change. A time, a signed link and a random text are only new. */
const isNews = (value: unknown) => typeof value === "string" || isMoment(value);

/** The fields that say something else at each question, although nothing has happened: the time now, or a link that is signed. */
export const findUnsteady = (one: unknown, other: unknown) => {
  const others = new Map(
    findLeaves(other).map(({ way, value }) => [way.join("."), value]),
  );

  const fields = findLeaves(one).flatMap(({ way, value }) => {
    const again = others.get(way.join("."));

    if (again === value || !isNews(value) || !isNews(again)) {
      return [];
    }

    return [toField(way)];
  });

  return new Set(fields);
};
