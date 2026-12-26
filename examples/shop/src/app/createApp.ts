import { createClient } from "@priemskiyyy/accord/client";
import { tanstack } from "@priemskiyyy/accord/tanstack";
import { QueryClient } from "@tanstack/react-query";
import type { Api } from "@/api/api";

/** The client of the shop, for the web and for a phone. It knows the types of the contract, and brings nothing of the server along. */
export const createApp = ({
  url,
  who,
  say,
}: {
  url: string;
  /** Who uses the app now. */
  who: () => string;
  /** Tells people something that no single screen is about. */
  say: (text: string) => void;
}) => {
  const queries = new QueryClient();

  const client = createClient<Api>({
    url,
    who,
    headers: () => ({ authorization: `Bearer ${who()}` }),
    guards: { version: { send: () => ({ app: "1.0.0" }) } },
    refused: {
      signedOut: () => {
        say("Please sign in again.");
      },
      outdated: ({ least }) => {
        say(`This app is too old. Get version ${least} or a newer one.`);
      },
    },
    cache: tanstack({ client: queries }),
  });

  return { client, queries };
};
