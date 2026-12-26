/** The way to a value without the places in lists. A list may be sorted by ids that are random. */
export const toField = (way: string[]) =>
  way.filter((part) => !/^\d+$/.test(part)).join(".");
