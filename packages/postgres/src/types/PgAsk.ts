/** What a pool of pg and a connection of it have in common. */
export type PgAsk = {
  query: (
    text: string,
    values: (string | number | null)[],
  ) => Promise<{ rows: object[] }>;
};
