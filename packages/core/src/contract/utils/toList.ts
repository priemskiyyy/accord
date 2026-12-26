/** The items of a list, and nothing for everything else. */
export const toList = (value: unknown): unknown[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value;
};
