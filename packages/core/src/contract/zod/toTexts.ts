/** The texts in something that nobody has given a type. */
export const toTexts = (value: unknown) => {
  if (!Array.isArray(value)) {
    return [];
  }

  const items: unknown[] = value;

  return items.filter((one) => typeof one === "string");
};
