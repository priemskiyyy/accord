/** Runs something until it is done, and gives `null` when time is up or whoever asked goes away before, also when nobody down there listens to the signal. React Native has neither `AbortSignal.timeout` nor `AbortSignal.any`. */
export const runInTime = async <Value>(
  { long, outer }: { long: number; outer: AbortSignal | undefined },
  run: (within: AbortSignal) => Promise<Value>,
) => {
  const deadline = new AbortController();
  const giveUp = () => deadline.abort();
  const timer = setTimeout(giveUp, long);

  const gone = new Promise<null>((done) => {
    deadline.signal.addEventListener("abort", () => {
      done(null);
    });
  });

  outer?.addEventListener("abort", giveUp);

  if (outer?.aborted === true) {
    giveUp();
  }

  try {
    return await Promise.race([gone, run(deadline.signal)]);
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener("abort", giveUp);
  }
};
