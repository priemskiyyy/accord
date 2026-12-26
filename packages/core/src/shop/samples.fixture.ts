import type { Api } from "src/shop/api.fixture";
import type { Samples } from "src/testing";

export type Person = { id: string; folder: string };

export const createPerson = (id: string): Person => ({
  id,
  folder: `folder_${id}`,
});

export const samples: Samples<Api, Person> = {
  folders: {
    list: () => ({}),
    get: ({ folder }) => ({ id: folder }),
    create: () => ({ name: "New" }),
    rename: ({ folder }) => ({ id: folder, name: "Other" }),
    delete: ({ folder }) => ({ id: folder }),
    quotes: {
      list: ({ folder }) => ({ id: folder }),
      add: ({ folder }) => ({ id: folder, text: "Be brave" }),
    },
  },
  widget: { get: () => ({}) },
};
