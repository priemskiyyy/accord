import type { Holds } from "src/index";
import { lay } from "src/tanstack/lay";
import type { Told } from "src/tanstack/types/internal/Told";
import { describe, expect, test } from "vitest";

const holds = (as: Holds["as"]): Holds => ({
  thing: "folder",
  as,
  id: "id",
  version: "revision",
});

const createTold = (
  as: "one" | "many",
  isPaged = { is: false },
): Told & { holds: Holds } => ({
  form: 1,
  who: "ada",
  path: "folders.list",
  from: [],
  holds: holds(as),
  isPaged: isPaged.is,
});

const first = { id: "1", name: "First" };
const second = { id: "2", name: "Second" };
const written = { id: "1", name: "New", secret: "s" };

describe("what a write says", () => {
  test("reaches only the fields that are shown", () => {
    expect(
      lay(createTold("many"), [first, second], {
        holds: holds("one"),
        value: written,
      }),
    ).toEqual([{ id: "1", name: "New" }, second]);
  });

  test("reaches every part of a long list, and keeps the parts where nothing changes", () => {
    const shown = {
      pages: [
        { items: [first], next: "2" },
        { items: [second], next: null },
      ],
      pageParams: [null, "2"],
    };

    const next = lay(createTold("many", { is: true }), shown, {
      holds: holds("one"),
      value: written,
    });

    expect(next).toEqual({
      pages: [
        { items: [{ id: "1", name: "New" }], next: "2" },
        { items: [second], next: null },
      ],
      pageParams: [null, "2"],
    });
    expect(next).toHaveProperty("pages.1", shown.pages[1]);
  });

  test("reaches everything that it names, when it names many", () => {
    expect(
      lay(createTold("many"), [first, second], {
        holds: holds("many"),
        value: [
          { id: "2", name: "B" },
          { id: "1", name: "A" },
        ],
      }),
    ).toEqual([
      { id: "1", name: "A" },
      { id: "2", name: "B" },
    ]);
  });

  test("takes what is gone out of a list, and leaves its own page to the server", () => {
    const write = { holds: holds("gone"), value: { id: "1" } };

    expect(lay(createTold("many"), [first, second], write)).toEqual([second]);
    expect(lay(createTold("one"), first, write)).toBe(first);
  });

  test("never covers something newer", () => {
    const shown = [{ ...first, revision: 3 }];

    expect(
      lay(createTold("many"), shown, {
        holds: holds("one"),
        value: { ...written, revision: 2 },
      }),
    ).toBe(shown);
  });

  test("changes nothing where there is nothing to change", () => {
    const list = [first, second, "not a thing"];

    for (const value of [
      { id: "3", name: "Third" },
      { id: "1" },
      { id: "1", name: undefined },
      null,
    ]) {
      const write = { holds: holds("one"), value };

      expect(lay(createTold("many"), list, write)).toBe(list);
      expect(lay(createTold("one"), first, write)).toBe(first);
      expect(lay(createTold("many", { is: true }), "?", write)).toBe("?");
    }
  });
});
