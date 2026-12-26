/** Whether it is an object with fields, and no list. */
export const isFields = (
  value: unknown,
): value is { [name: string]: unknown } =>
  typeof value === "object" && value !== null && !Array.isArray(value);
