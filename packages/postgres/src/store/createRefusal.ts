type Hearer = ((value: unknown) => unknown) | undefined;

/** Takes every name and every call, like a question that is being written, and fails when somebody waits for it. An error that is thrown at once would end the process when it happens in a timer. */
export const createRefusal = (message: string) => {
  const refuse = () => Promise.reject<unknown>(new Error(message));

  /** What somebody calls who waits for an answer. */
  const waiting = new Map<PropertyKey, unknown>([
    ["then", (heard: Hearer, failed: Hearer) => refuse().then(heard, failed)],
    ["catch", (failed: Hearer) => refuse().catch(failed)],
    ["finally", (done: () => void) => refuse().finally(done)],
  ]);

  const refusal: object = new Proxy(refuse, {
    get: (_, name) => waiting.get(name) ?? refusal,
    apply: () => refusal,
  });

  return refusal;
};
