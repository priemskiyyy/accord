/** For whoever has not said where it goes. The app hears `broken`, and somebody has to find out why. */
export const reportToConsole = (
  error: unknown,
  { operation }: { operation: string },
) => {
  console.error(`Accord: this app broke while it asked ${operation}`, error);
};
