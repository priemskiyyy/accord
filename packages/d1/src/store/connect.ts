import type { D1 } from "src/types/D1";
import type { Value } from "src/types/Value";

type Row = { [column: string]: unknown };

const isRow = (value: unknown): value is Row =>
  typeof value === "object" && value !== null;

export const connect = (db: D1) => {
  const write = (text: string, values: Value[]) =>
    db.prepare(text).bind(...values);

  return {
    write,
    ask: async (text: string, values: Value[]) => {
      const { results } = await write(text, values).all();

      return results.filter(isRow);
    },
  };
};
