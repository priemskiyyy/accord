import { useSyncExternalStore } from "react";
import { useAccord } from "src/react/useAccord";

/** The client, for a hook that shows something. When somebody else signs in, it is drawn again, also where nothing else says so. */
export const useClient = () => {
  const client = useAccord();

  useSyncExternalStore(client.watchWho, client.who, client.who);

  return client;
};
