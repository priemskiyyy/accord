import { use } from "react";
import { AccordContext } from "src/react/AccordContext";

/** The client of this app, for what has no hook: `client.heard(change)`, or `client.ask` outside of a screen. */
export const useAccord = () => {
  const client = use(AccordContext);

  if (client === null) {
    throw new Error(
      "Accord: there is no client here. Put AccordProvider around the app.",
    );
  }

  return client;
};
