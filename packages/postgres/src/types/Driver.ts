import type { Row } from "src/types/Row";

/**
 * What the store needs of a database client. For one that has no function here, write these two. A driver that you wrote for Relay fits as it is.
 *
 * @example
 * ```ts
 * const driver: Driver<Client> = {
 *   query: async (text, values, transaction) =>
 *     (await (transaction ?? client).run(text, values)).rows,
 *   transaction: (run) => client.transaction(run),
 * };
 * ```
 */
export type Driver<Tx> = {
  /** Asks one question with `$1`, `$2` in it, in this transaction or in none. */
  query: (
    text: string,
    values: (string | number | null)[],
    transaction: Tx | null,
  ) => Promise<Row[]>;
  /** Saves when `run` is done, and takes everything back when it throws. */
  transaction: (
    run: (transaction: Tx) => Promise<void>,
  ) => PromiseLike<unknown>;
};
