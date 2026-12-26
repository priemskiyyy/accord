/** The same value with its fields in order, so that the same input is always the same text. */
export const sortFields = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(sortFields);
  }

  if (typeof value !== "object" || value === null) {
    return value;
  }

  const names = [...Object.keys(value)].sort();
  const fields = new Map(Object.entries(value));

  return Object.fromEntries(
    names.map((name) => [name, sortFields(fields.get(name))]),
  );
};
