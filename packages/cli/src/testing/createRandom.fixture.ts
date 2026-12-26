/** The same seed brings the same numbers: whole ones, from 0 up to below `most`. */
export const createRandom = (seed: number) => {
  let state = (seed % 2_147_483_646) + 1;

  return (most: number) => {
    state = (state * 48_271) % 2_147_483_647;

    return state % most;
  };
};
