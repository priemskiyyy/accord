import { sortFields } from "src/server/sortFields";

/** Whether two values are the same on the network, whatever the order of their fields. */
export const isSame = (one: unknown, other: unknown) =>
  JSON.stringify(sortFields(one)) === JSON.stringify(sortFields(other));
