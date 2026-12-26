import type { Driver } from "src/types/Driver";

/** Forgets old answers, and the limits whose time is over. */
export const forgetOld = async <Tx>(driver: Driver<Tx>, before: Date) => {
  const gone = await driver.query(
    `with over as (
      delete from accord_limits where until <= now()
    ), gone as (
      delete from accord_once where at < $1::timestamptz returning 1
    )
    select count(*)::float8 as count from gone`,
    [before.toISOString()],
    null,
  );

  return gone.reduce((sum, { count }) => {
    if (typeof count !== "number") {
      return sum;
    }

    return sum + count;
  }, 0);
};
