/** Longer each time, and never all apps at the same moment. */
export const waitLonger = (turn: number) =>
  new Promise<void>((done) => {
    setTimeout(done, Math.random() * 300 * 2 ** turn);
  });
