import { lockSchema } from "src/lock/lockSchema";

/** Reads a lock, or says that it is none. */
export const parseLock = (text: string, file: string) => {
  const wrong = `${file} is no lock of Accord. Did two branches write it at once? Take the one of the last release from Git`;

  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new Error(`${wrong}.`, { cause: error });
  }

  const { success, data, error } = lockSchema.safeParse(value);

  if (!success) {
    const [first] = error.issues;

    throw new Error(`${wrong}: ${first?.path.join(".")}, ${first?.message}`, {
      cause: error,
    });
  }

  return data;
};
