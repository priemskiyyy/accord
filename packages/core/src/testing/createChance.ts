const FACTOR = 48_271;
const MOST = 2_147_483_647;

/** Seeds beside each other begin nearly alike, and are far apart after so many steps. */
const WARM_UP = 5;

/** Decides by chance, and the same way every time for the same seed. */
export const createChance = (seed: number) => {
  let state = (Math.abs(Math.trunc(seed)) % (MOST - 1)) + 1;

  const next = () => {
    state = (state * FACTOR) % MOST;

    return state / MOST;
  };

  for (let step = 0; step < WARM_UP; step += 1) {
    next();
  }

  return {
    is: (often: number) => next() < often,
    below: (most: number) => Math.floor(next() * most),
  };
};
