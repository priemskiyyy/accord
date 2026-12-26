import type { QuoteRow } from "src/shop/gives.fixture";

const PAGE = 2;

export const cutPage = (rows: QuoteRow[], cursor: string | null) => {
  const from =
    cursor === null ? 0 : rows.findIndex(({ id }) => id === cursor) + 1;

  const items = rows.slice(from, from + PAGE);
  const last = items.at(-1);

  if (last === undefined || from + PAGE >= rows.length) {
    return { items, next: null };
  }

  return { items, next: last.id };
};
