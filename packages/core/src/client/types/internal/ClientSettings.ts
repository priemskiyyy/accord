import type { Seconds } from "src/guards/types/Seconds";

/** What every client may be told, whatever its contract is. */
export type ClientSettings = {
  /** Where the server is: `https://api.example.com/api`. */
  url: string;
  /** Calls `tell` when somebody signs in or out, as the `subscribe` of a store does. Then every screen knows it at once. Without it, they know it with the next question that anybody asks. */
  watchWho?: (tell: () => void) => () => void;
  /** What every request carries beside the contract, such as a session where there are no cookies. */
  headers?: () =>
    { [name: string]: string } | Promise<{ [name: string]: string }>;
  /** How long one try may take. After that it counts as lost, and is sent again if that is safe. Without it, 30 seconds. */
  patience?: Seconds;
  /** Makes the key for one write that has `once`: any text of up to 255 letters, and a new one each time. Without it, a UUID. */
  createKey?: () => string;
  /** Gets what went wrong in the app's own part of the client: in `headers`, `send` or `refused`. Without it, it goes to the console. */
  report?: (error: unknown, place: { operation: string }) => void;
  /** Stands for the network, in tests or where `fetch` is another one. */
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  /** How long to wait before the next try. The first one is 0. */
  wait?: (turn: number) => Promise<void>;
};
