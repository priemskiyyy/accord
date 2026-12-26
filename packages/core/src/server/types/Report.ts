/** Writes down what went wrong, and gives back the number that the client hears. The reason never leaves the server. */
export type Report = (error: unknown, place: { operation: string }) => string;
