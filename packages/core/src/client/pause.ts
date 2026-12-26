/** Goes on when the waiting is over, however it ended, or when whoever asked has gone away. */
export const pause = (
  wait: () => Promise<void>,
  signal: AbortSignal | undefined,
) =>
  new Promise<void>((done) => {
    const goOn = () => {
      signal?.removeEventListener("abort", goOn);
      done();
    };

    const waiting = async () => wait();

    signal?.addEventListener("abort", goOn);
    waiting().then(goOn, goOn);
  });
