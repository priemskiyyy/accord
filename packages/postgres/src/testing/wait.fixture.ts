export const wait = (long: number) =>
  new Promise<void>((done) => {
    setTimeout(done, long);
  });
