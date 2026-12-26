/** How many may be inside of `once` at the same moment, so that a connection is always left for `limit`. */
export const readAtOnce = (
  atOnce: number | undefined,
  connections: number | undefined,
) => {
  if (connections !== undefined && connections < 2) {
    throw new Error(
      "Accord: this client has one connection. `once` holds one while the work runs, and `limit` needs another. Give it two or more.",
    );
  }

  if (atOnce !== undefined) {
    if (!Number.isInteger(atOnce) || atOnce < 1) {
      throw new Error(
        `Accord: \`atOnce\` is ${atOnce}, and has to be a whole number from 1 on.`,
      );
    }

    if (connections !== undefined && atOnce >= connections) {
      throw new Error(
        `Accord: \`atOnce\` is ${atOnce}, and this client has ${connections} connections. Say ${connections - 1} or less, because \`limit\` needs one beside them.`,
      );
    }

    return atOnce;
  }

  if (connections === undefined) {
    throw new Error(
      "Accord: this client does not say how many connections it has. Say `atOnce`: one less than there are.",
    );
  }

  return connections - 1;
};
