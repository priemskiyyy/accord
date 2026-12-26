/**
 * The two tables, for a migration of yours. It may run twice.
 *
 * @example
 * ```ts
 * await sql.unsafe(schema);
 * ```
 */
export const schema = `create table if not exists accord_once (
  key text primary key,
  input text not null,
  answer text,
  at timestamptz not null default now()
);

create index if not exists accord_once_at on accord_once (at);

create table if not exists accord_limits (
  name text primary key,
  until timestamptz not null,
  used integer not null
);
`;
