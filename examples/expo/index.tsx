import { focusManager } from "@tanstack/react-query";
import { registerRootComponent } from "expo";
import { AppState, Platform } from "react-native";
import { App } from "src/App";
import { session } from "src/session";
import { createApp } from "@/app/createApp";
import "@/app/registered";

// An emulator of Android has an address of its own for the computer that it runs on.
const HOST = Platform.select({ android: "10.0.2.2", default: "localhost" });

const { client, queries } = createApp({
  url: `http://${HOST}:4600/api`,
  who: () => session.person,
  say: (text) => {
    session.tell(text);
  },
});

// A phone has no window that gets the focus. So TanStack Query hears it here, and what is old is asked again when somebody comes back.
focusManager.setEventListener((setFocused) => {
  const { remove } = AppState.addEventListener("change", (state) => {
    setFocused(state === "active");
  });

  return remove;
});

const Root = () => <App client={client} queries={queries} />;

registerRootComponent(Root);
