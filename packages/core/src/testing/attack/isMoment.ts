/** Milliseconds since 1970 are larger, and a count is not. */
const MOMENT = 1e11;

/** `2026-12-26T00:46:27.045Z`, and `2026-12-26 00:46:27` as databases write it. */
const WRITTEN = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

/** Whether a value is a point in time. */
export const isMoment = (value: unknown) => {
  if (typeof value === "string") {
    return WRITTEN.test(value);
  }

  return typeof value === "number" && value > MOMENT;
};
