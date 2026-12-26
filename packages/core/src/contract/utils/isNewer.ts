const isNumber = (text: string) => /^\d+$/.test(text);

/** Whether a version is newer than another one. A text may be a time, or a number that is too large for JSON. Two that cannot be compared are never newer. */
export const isNewer = (one: unknown, other: unknown) => {
  if (typeof one === "number" && typeof other === "number") {
    return one > other;
  }

  if (typeof one !== "string" || typeof other !== "string") {
    return false;
  }

  if (isNumber(one) && isNumber(other)) {
    return BigInt(one) > BigInt(other);
  }

  return one > other;
};
