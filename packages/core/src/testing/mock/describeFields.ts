/** What does not fit, in one line: `id: invalid_format, name: invalid_type`. */
export const describeFields = (fields: { [place: string]: string }) =>
  Object.entries(fields)
    .map(([place, problem]) => `${place}: ${problem}`)
    .join(", ");
