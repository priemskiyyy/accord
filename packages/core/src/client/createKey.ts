/**
 * A name for one write, so that the server knows it again.
 *
 * React Native has no `crypto`, and a page without HTTPS has no `randomUUID`. The name belongs to a person and an operation and is no secret, so there the time and chance are enough.
 */
export const createKey = () => {
  const platform: { crypto?: Partial<Crypto> } = globalThis;

  if (platform.crypto?.randomUUID !== undefined) {
    return platform.crypto.randomUUID();
  }

  const time = Date.now().toString(16).padStart(12, "0");

  return `${time.slice(0, 8)}-${time.slice(8)}-7xxx-8xxx-xxxxxxxxxxxx`.replaceAll(
    "x",
    () => Math.floor(Math.random() * 16).toString(16),
  );
};
