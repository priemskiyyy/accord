/** What goes wrong when an answer is written down as JSON, or `null`. Through `z.any()` comes everything, such as a bigint. */
export const findUnwritten = (value: unknown): unknown => {
  try {
    JSON.stringify(value);

    return null;
  } catch (error) {
    return error;
  }
};
