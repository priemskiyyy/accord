import { retry } from "src/store/retry";
import type { Driver } from "src/types/Driver";

/** A question may be late: it has begun in the last minute, and others have counted in this one already. It counts where they do. */
const IS_SAME =
  "had.until between excluded.until and excluded.until + $2::float8 * interval '1 millisecond'";

const COUNT = `with clock as (
  select to_timestamp((floor(extract(epoch from clock_timestamp()) * 1000 / $2::float8) + 1) * $2::float8 / 1000) as until
), counted as (
  insert into accord_limits as had (name, until, used)
  select $1::text, until, 1 from clock
  on conflict (name) do update set
    used = case when ${IS_SAME} then had.used + 1 else 1 end,
    until = case when ${IS_SAME} then had.until else excluded.until end
  where not (${IS_SAME}) or had.used < $3::float8
  returning 1
)
select (select count(*) from counted)::float8 as counted, round(extract(epoch from until) * 1000)::float8 as until
from clock`;

/** Counts one in this minute, hour or day, or says when the next one begins. The clock is the one of the database, so that all servers count the same. */
export const countOne = async <Tx>(
  driver: Driver<Tx>,
  { name, most, long }: { name: string; most: number; long: number },
) => {
  const [row] = await retry(() =>
    driver.query(COUNT, [name, long, most], null),
  );

  if (row === undefined || typeof row["until"] !== "number") {
    throw new Error("Accord: the driver has given no row for a limit.");
  }

  if (row["counted"] === 1) {
    return null;
  }

  return row["until"];
};
