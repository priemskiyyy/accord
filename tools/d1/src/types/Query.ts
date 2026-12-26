/** What Drizzle builds, before it is run. */
export type Query = { toSQL: () => { sql: string; params: unknown[] } };
