import { serve } from "src/server";
import { api } from "src/shop/api.fixture";
import { createGuards } from "src/shop/createGuards.fixture";
import { createWork } from "src/shop/createWork.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import { createPerson } from "src/shop/samples.fixture";
import type { Person } from "src/shop/samples.fixture";
import { refuseWith } from "src/testing";
import type { Force, World } from "src/testing";

/** The shop as `attack` wants it. */
export const createShopWorld = (force: Force | null): World<Person> => {
  const world = createWorld();

  return {
    serve: serve(api, {
      guards: refuseWith(createGuards(world), force),
      work: createWork(world),
      report: () => "e1",
    }),
    ada: createPerson("ada"),
    bob: createPerson("bob"),
    refused: { plan: createPerson("cy") },
    headersOf: (person) => {
      if (person === null) {
        return new Headers();
      }

      return new Headers({ authorization: person.id });
    },
  };
};
