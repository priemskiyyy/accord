import { createRefs } from "src/client";
import { api } from "src/shop/api.fixture";
import { createShopApp } from "src/shop/createShopApp.fixture";
import { quiet, watch, watchPages } from "src/shop/watch.fixture";
import { createChance } from "src/testing/createChance";
import { wait } from "src/testing/store/wait";
import { expect, test } from "vitest";

const { folders, widget } = createRefs(api);

/** How many stories are told. `STORIES=5000 pnpm vitest run random` tells more of them. */
const STORIES = Number.parseInt(process.env["STORIES"] ?? "40", 10);

/** Two phones of one person write at the same time over a bad network, and look at everything while they do. */
const tell = async (seed: number) => {
  const chance = createChance(seed + 1);
  const { world, createPhone } = createShopApp();
  /** Every other story has a good network. No screen has a reason to be old there. */
  const isGood = seed % 2 === 1;
  const network = { isBad: !isGood };

  const bend =
    (send: (url: string, init: RequestInit) => Promise<Response>) =>
    async (url: string, init: RequestInit) => {
      await wait(chance.below(3));

      if (network.isBad && chance.is(0.1)) {
        throw new TypeError("It never arrived");
      }

      const answer = await send(url, init);

      await wait(chance.below(3));

      if (network.isBad && chance.is(0.1)) {
        throw new TypeError("Nobody heard the answer");
      }

      return answer;
    };

  world.folders.set("folder_1", {
    id: "folder_1",
    name: "Second",
    revision: 1,
    owner: "ada",
    secret: "",
  });

  const phones = [
    createPhone({ bend, isListening: true }),
    createPhone({ bend, isListening: true }),
  ];

  const ids = ["folder_ada", "folder_1"];

  const screens = await Promise.all(
    phones.map(async (phone) => ({
      phone,
      one: [
        await watch(phone, folders.list, {}),
        await watch(phone, widget.get, {}),
        ...(await Promise.all(
          ids.map(async (id) => watch(phone, folders.get, { id })),
        )),
      ],
      pages: await Promise.all(
        ids.map(async (id) => watchPages(phone, folders.quotes.list, { id })),
      ),
    })),
  );

  const act = async () => {
    const { client, queries } = phones[chance.below(2)] ?? phones[0] ?? never();
    const id = ids[chance.below(2)] ?? "";
    const what = chance.below(12);

    if (what < 6) {
      return client.ask(folders.rename, {
        id,
        name: `Name ${chance.below(9)}`,
      });
    }

    if (what === 6) {
      return client.ask(folders.delete, { id });
    }

    if (what < 9) {
      return client.ask(folders.quotes.add, { id, text: "More" });
    }

    if (what === 9) {
      const isFree = world.users.get("ada")?.plan === "free";

      world.users.set("ada", { id: "ada", plan: isFree ? "pro" : "free" });

      return undefined;
    }

    return queries.refetchQueries();
  };

  const acting: Promise<unknown>[] = [];

  for (let step = 0; step < 14; step += 1) {
    acting.push(act());
    await wait(chance.below(4));
  }

  network.isBad = false;
  await Promise.all(acting);

  const { client } = createPhone();

  const asked = [
    await client.ask(folders.list, {}),
    await client.ask(widget.get, {}),
    ...(await Promise.all(
      ids.map(async (id) => client.ask(folders.get, { id })),
    )),
    ...(await Promise.all(
      ids.map(async (id) =>
        client.ask(folders.quotes.list, { id, cursor: null }),
      ),
    )),
  ].map((said) => {
    if (said.status !== "ok") {
      return said;
    }

    if ("items" in said.value) {
      return { status: "ok", isOld: false, value: said.value.items };
    }

    return { status: "ok", isOld: false, value: said.value };
  });

  for (const { phone, one, pages } of screens) {
    await quiet(phone);

    const seen = [...one, ...pages].map(({ see }) => see());

    // Nobody has helped yet. A screen is right, or it says that it may be old.
    seen.forEach((said, place) => {
      if (said.status === "stopped") {
        expect(isGood, `story ${seed}`).toBe(false);

        return;
      }

      if (said.status === "ok" && said.isOld) {
        expect(isGood, `story ${seed}`).toBe(false);

        return;
      }

      expect(said, `story ${seed}, screen ${place}`).toEqual(asked[place]);
    });

    await phone.queries.refetchQueries();

    expect(
      [...one, ...pages].map(({ see }) => see()),
      `story ${seed}, asked again`,
    ).toEqual(asked);
  }
};

const never = () => {
  throw new Error("There are two phones.");
};

test("whatever happens at the same moment, every screen is right in the end", async () => {
  for (let seed = 1; seed <= STORIES; seed += 1) {
    await tell(seed);
  }
}, 600_000);
