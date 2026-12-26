const MOST_LETTERS = 40;
const MOST_ITEMS = 3;

const shorten = (_: string, value: unknown) => {
  if (typeof value === "string" && value.length > MOST_LETTERS) {
    return `${value.slice(0, 10)}... (${value.length} letters)`;
  }

  if (Array.isArray(value) && value.length > MOST_ITEMS) {
    const items: unknown[] = value;

    return [...items.slice(0, 1), `... (${value.length} items)`];
  }

  return value;
};

/** A value for a person who reads it in CI. A text of 100,001 letters says nothing. */
export const formatValue = (value: unknown) => JSON.stringify(value, shorten);
