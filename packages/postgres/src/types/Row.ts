/** One row of an answer. The store asks only for texts and numbers, which every client reads in the same way. */
export type Row = { [column: string]: unknown };
