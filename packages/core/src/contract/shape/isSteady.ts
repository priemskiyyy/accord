import { CHANGES } from "src/contract/shape/CHANGES";

/** Whether a check surely leaves a value as it is. One that refuses changes nothing, and one that nobody here can read may do anything. */
export const isSteady = (check: string, value: unknown) => {
  const change = CHANGES[check];

  if (change === undefined) {
    return !check.startsWith("changed by ");
  }

  return typeof value === "string" && change(value) === value;
};
