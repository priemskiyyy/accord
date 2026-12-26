/**
 * What postgres.js and the SQL of Bun have in common.
 *
 * @example
 * ```ts
 * const sql: SqlClient<TransactionSql> = postgres(process.env.DATABASE_URL);
 * ```
 */
export type SqlClient<Tx> = SqlAsk & {
  begin: {
    (run: (transaction: Tx) => Promise<void>): PromiseLike<unknown>;
    // The clients have this one too, and TypeScript reads the type of a transaction from the last one.
    (
      options: string,
      run: (transaction: Tx) => Promise<void>,
    ): PromiseLike<unknown>;
  };
  options: { max?: number | undefined };
};

type SqlAsk = {
  unsafe: (
    text: string,
    values: (string | number | null)[],
  ) => PromiseLike<Iterable<object>>;
};
