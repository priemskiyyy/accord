/**
 * The two tables, for a migration of yours. It may run twice, and each line is one statement, as `exec` of D1 wants it.
 *
 * @example
 * ```ts
 * await env.DB.exec(schema);
 * ```
 */
export const schema = [
  "create table if not exists accord_once (key text primary key, input text not null, answer text not null, at integer not null);",
  "create index if not exists accord_once_at on accord_once (at);",
  "create table if not exists accord_limits (name text primary key, until integer not null, used integer not null) without rowid;",
  "",
].join("\n");
