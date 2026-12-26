const MOMENT = /^\d{4}-\d{2}-\d{2}T/;

/** A version that is newer than this one, by the rule of the cache: a larger number, or a text that comes later. */
export const grow = (version: unknown) => {
  if (typeof version === "number") {
    return version + 1;
  }

  if (typeof version !== "string") {
    return version;
  }

  if (MOMENT.test(version)) {
    return new Date(Date.parse(version) + 1000).toISOString();
  }

  return `${version}1`;
};
