import { createRefs } from "src/client";
import { api } from "src/shop/api.fixture";
import { expect, test } from "vitest";

test("every operation gets its name, in the place where it stands", () => {
  const { folders, widget } = createRefs(api);

  expect(folders.quotes.add).toEqual({
    path: "folders.quotes.add",
    operation: api.folders.quotes.add,
  });
  expect(widget.get.path).toBe("widget.get");
});
