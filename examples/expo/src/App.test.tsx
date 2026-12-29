import { afterEach, expect, jest, test } from "@jest/globals";
import { hono } from "@priemskiyyy/accord/hono";
import { serve } from "@priemskiyyy/accord/server";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { App } from "src/App";
import { session } from "src/session";
import { api } from "@/api/api";
import { createApp } from "@/app/createApp";
import { createGuards } from "@/server/createGuards";
import { createShelf } from "@/server/createShelf";
import { createWork } from "@/server/createWork";

/** The app of the phone over the real server, without a network between them. */
const open = () => {
  const shelf = createShelf();

  shelf.signUp("ada");

  const app = hono(
    serve(api, { guards: createGuards(shelf), work: createWork(shelf) }),
  );

  const network = { isOff: false };
  const asked: string[] = [];

  jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    asked.push(new URL(`${url}`).pathname);

    if (network.isOff) {
      throw new TypeError("Network request failed");
    }

    return app.request(`${url}`.replace("http://shop", ""), init);
  });

  const { client, queries } = createApp({
    url: "http://shop",
    who: () => session.person,
    say: (text) => {
      session.tell(text);
    },
  });

  render(<App client={client} queries={queries} />);

  return { network, queries, asked };
};

let opened: ReturnType<typeof open> | null = null;

afterEach(() => {
  opened?.queries.clear();
  jest.restoreAllMocks();
});

test("the shop on a phone: add, rename, delete, and a network that is gone", async () => {
  opened = open();

  expect(await screen.findByLabelText("Name of First")).toBeOnTheScreen();

  // Somebody looks at a name and leaves it as it is.
  fireEvent(screen.getByLabelText("Name of First"), "endEditing", {
    nativeEvent: { text: "First" },
  });

  const field = screen.getByLabelText("New folder");

  fireEvent.changeText(field, "Second");
  fireEvent(field, "submitEditing");
  fireEvent(field, "submitEditing");

  expect(screen.getByText("Sending.")).toBeOnTheScreen();
  expect(await screen.findByLabelText("Name of Second")).toBeOnTheScreen();
  expect(opened.asked.filter((path) => path !== "/folders/list")).toEqual([
    "/folders/create",
  ]);
  expect(screen.queryAllByText("Sending.").length).toBe(0);

  fireEvent.changeText(field, " ");
  fireEvent(field, "submitEditing");

  expect(await screen.findByText("Please look at: name.")).toBeOnTheScreen();

  fireEvent(screen.getByLabelText("Name of Second"), "endEditing", {
    nativeEvent: { text: "Renamed" },
  });

  expect(await screen.findByLabelText("Name of Renamed")).toBeOnTheScreen();

  fireEvent.press(screen.getByLabelText("Delete Renamed"));
  // Jest needs a second to print an element that it did not expect, and `waitFor` has no more than that. So it only hears how many there are.
  await waitFor(() => {
    expect(screen.queryAllByLabelText("Name of Renamed").length).toBe(0);
  });

  opened.network.isOff = true;
  fireEvent(screen.getByLabelText("Name of First"), "endEditing", {
    nativeEvent: { text: "Lost" },
  });

  expect(
    await screen.findByText("There is no connection.", {}, { timeout: 20_000 }),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText("Name of First")).toBeOnTheScreen();
});

test("somebody who is not signed in hears it in one place", async () => {
  session.person = "stranger";
  opened = open();

  expect(await screen.findByText("Please sign in again.")).toBeOnTheScreen();
  session.person = "ada";
});
