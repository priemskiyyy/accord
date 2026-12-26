import type { D1 } from "@priemskiyyy/d1";
import { CLOCK } from "src/store/CLOCK";

// Nobody writes down whether D1 hands over a number as 3 or as 3.0, and 3.0 divides in another way.
const UNTIL = `(${CLOCK} / cast(?2 as integer) + 1) * cast(?2 as integer)`;

const COUNT = `insert into accord_limits (name, until, used) values (?1, ${UNTIL}, 1) on conflict (name) do update set used = iif(until = excluded.until, used + 1, 1), until = excluded.until where until <> excluded.until or used < ?3 returning 1`;

/** Counts one in this minute, hour or day, or says when the next one begins. */
export const createCounter =
  (db: D1) =>
  async ({
    name,
    most,
    long,
  }: {
    name: string;
    most: number;
    long: number;
  }) => {
    const [counted, had] = await db.batch([
      db.prepare(COUNT).bind(name, long, most),
      db.prepare("select until from accord_limits where name = ?1").bind(name),
    ]);

    if (counted?.results.length === 1) {
      return null;
    }

    const row = had?.results[0];

    if (typeof row !== "object" || row === null || !("until" in row)) {
      throw new Error("Accord: D1 has given no row for a limit.");
    }

    if (typeof row.until !== "number") {
      throw new Error("Accord: D1 has given a limit without a number.");
    }

    return row.until;
  };
