/** Waits for an answer, and gives `null` when none has come in time. */
export const withPatience = async <Value>(
  waiting: Promise<Value>,
  patience: number,
) => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      waiting,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          resolve(null);
        }, patience);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};
