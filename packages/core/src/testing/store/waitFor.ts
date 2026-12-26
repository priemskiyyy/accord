import { wait } from "src/testing/store/wait";

/** Waits until this is true, or for about 50 milliseconds. */
export const waitFor = async (check: () => Promise<boolean> | boolean) => {
  for (let turn = 0; turn < 50; turn += 1) {
    if (await check()) {
      return;
    }

    await wait(1);
  }
};
