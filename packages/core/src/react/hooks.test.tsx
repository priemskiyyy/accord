// @vitest-environment jsdom

import { QueryClientProvider } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { StrictMode } from "react";
import { createRefs } from "src/client";
import type { Client } from "src/client";
import {
  AccordProvider,
  useAccord,
  useOne,
  usePages,
  useSend,
} from "src/react";
import { api } from "src/shop/api.fixture";
import { createShopApp } from "src/shop/createShopApp.fixture";
import { afterEach, describe, expect, test, vi } from "vitest";

const { folders } = createRefs(api);
const a = { id: "folder_ada" };
const noId: { id: string | null } = { id: null };

const createWrapper =
  ({ client, queries }: { client: Client; queries: QueryClient }) =>
  ({ children }: { children: ReactNode }) => (
    <StrictMode>
      <QueryClientProvider client={queries}>
        <AccordProvider client={client}>{children}</AccordProvider>
      </QueryClientProvider>
    </StrictMode>
  );

const open = () => {
  const shop = createShopApp();
  const network = { isOff: false };

  const phone = shop.createPhone({
    bend: (send) => async (url, init) => {
      if (network.isOff) {
        throw new TypeError("Network request failed");
      }

      return send(url, init);
    },
  });

  return { ...shop, ...phone, network, wrapper: createWrapper(phone) };
};

const add = (world: ReturnType<typeof open>["world"], count: number) => {
  for (let number = 0; number < count; number += 1) {
    world.quotes.push({
      id: `quote_${number}`,
      folder: "folder_ada",
      text: `${number}`,
      mood: "calm",
    });
  }
};

afterEach(cleanup);

describe("a query", () => {
  test("loads, shows, and asks once more when somebody wants it", async () => {
    const { wrapper, world } = open();
    const { result } = renderHook(() => useOne(folders.get, a), { wrapper });

    expect(result.current).toMatchObject({ status: "pending" });
    await waitFor(() => {
      expect(result.current).toMatchObject({
        status: "ok",
        isOld: false,
        value: { name: "First" },
      });
    });

    const folder = world.folders.get("folder_ada");

    if (folder !== undefined) {
      folder.name = "Other";
    }

    await act(async () => result.current.again());
    await waitFor(() => {
      expect(result.current).toMatchObject({ value: { name: "Other" } });
    });
  });

  test("asks nothing as long as the id is not known", async () => {
    const { wrapper, client } = open();
    const ask = vi.spyOn(client, "ask");

    const { result, rerender } = renderHook(
      ({ id }: typeof noId) => useOne(folders.get, id === null ? null : { id }),
      { wrapper, initialProps: noId },
    );

    await act(async () => result.current.again());
    await waitFor(() => {
      expect(result.current).toMatchObject({ status: "pending" });
    });
    expect(ask).not.toHaveBeenCalled();

    rerender({ id: "folder_ada" });
    await waitFor(() => {
      expect(result.current.status).toBe("ok");
    });
  });

  test("keeps what it has shown without a network, and says so", async () => {
    const { wrapper, network } = open();
    const { result } = renderHook(() => useOne(folders.list, {}), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("ok");
    });

    network.isOff = true;
    await act(async () => result.current.again());
    await waitFor(() => {
      expect(result.current).toMatchObject({ status: "ok", isOld: true });
    });
  });

  test("starts anew when somebody else signs in", async () => {
    const { wrapper, state } = open();

    const { result, rerender } = renderHook(() => useOne(folders.list, {}), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current).toMatchObject({ value: [{ id: "folder_ada" }] });
    });

    state.who = "bob";
    rerender();

    expect(result.current).toMatchObject({ status: "pending" });
    await waitFor(() => {
      expect(result.current).toMatchObject({ value: [{ id: "folder_bob" }] });
    });
  });
});

describe("a long list", () => {
  test("grows, and says when there is no more", async () => {
    const { wrapper, world } = open();

    add(world, 4);

    const { result } = renderHook(() => usePages(folders.quotes.list, a), {
      wrapper,
    });

    expect(result.current).toMatchObject({ status: "pending" });
    expect(result.current.more).toBeUndefined();

    await waitFor(() => {
      expect(result.current).toMatchObject({ value: { length: 2 } });
    });

    await act(async () => result.current.more?.());
    await waitFor(() => {
      expect(result.current).toMatchObject({ value: { length: 4 } });
    });
    await act(async () => result.current.more?.());
    await waitFor(() => {
      expect(result.current).toMatchObject({ value: { length: 5 } });
    });
    expect(result.current.more).toBeUndefined();
  });

  test("stays as it is when only the next part fails, and can try again", async () => {
    const { wrapper, world, network } = open();

    add(world, 2);

    const { result } = renderHook(() => usePages(folders.quotes.list, a), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current).toMatchObject({ value: { length: 2 } });
    });

    network.isOff = true;
    await act(async () => result.current.more?.());
    await waitFor(() => {
      expect(result.current).toMatchObject({
        status: "ok",
        isOld: false,
        value: { length: 2 },
        moreFailed: { status: "stopped", why: "offline" },
      });
    });

    network.isOff = false;
    await act(async () => result.current.more?.());
    await waitFor(() => {
      expect(result.current).toMatchObject({ value: { length: 3 } });
    });
    expect(result.current.moreFailed).toBeUndefined();
  });

  test("asks nothing as long as the id is not known", async () => {
    const { wrapper, client } = open();
    const ask = vi.spyOn(client, "ask");

    const { result } = renderHook(() => usePages(folders.quotes.list, null), {
      wrapper,
    });

    await act(async () => result.current.again());
    await waitFor(() => {
      expect(result.current).toMatchObject({ status: "pending" });
    });
    expect(ask).not.toHaveBeenCalled();
  });

  test("asks for all of it again", async () => {
    const { wrapper, world } = open();

    const { result } = renderHook(() => usePages(folders.quotes.list, a), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current).toMatchObject({ value: { length: 1 } });
    });

    add(world, 1);
    await act(async () => result.current.again());
    await waitFor(() => {
      expect(result.current).toMatchObject({ value: { length: 2 } });
    });
  });
});

describe("a request", () => {
  test("says what became of it, and whether one is on its way", async () => {
    const { wrapper } = open();
    const { result } = renderHook(() => useSend(folders.rename), { wrapper });

    expect(result.current.isSending).toBe(false);

    let asking: Promise<{ status: string }> | null = null;

    act(() => {
      asking = result.current({ ...a, name: "New" });
    });

    expect(result.current.isSending).toBe(true);
    await act(async () => {
      expect(await asking).toMatchObject({
        status: "ok",
        value: { name: "New" },
      });
    });
    expect(result.current.isSending).toBe(false);
  });

  test("looks at an input before, and says why it would be refused", async () => {
    const { wrapper, world } = open();

    const { result, rerender } = renderHook(() => useSend(folders.rename), {
      wrapper,
    });

    expect(result.current.check({ ...a, name: "" })).toEqual({
      status: "invalid",
      fields: { name: "too_small" },
    });
    expect(result.current.refusal).toBeUndefined();

    world.users.set("ada", { id: "ada", plan: "free" });
    rerender();

    expect(result.current.refusal).toEqual({
      status: "planNeeded",
      plan: "pro",
    });
  });

  test("is the same function until something about it changes", async () => {
    const { wrapper, world } = open();

    const { result, rerender } = renderHook(() => useSend(folders.rename), {
      wrapper,
    });

    const first = result.current;

    rerender();
    expect(result.current).toBe(first);

    world.users.set("ada", { id: "ada", plan: "free" });
    rerender();

    const second = result.current;

    expect(second).not.toBe(first);
    rerender();
    expect(result.current).toBe(second);
  });
});

test("a hook without a client says what is missing", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  expect(() => renderHook(() => useAccord())).toThrow(
    "Accord: there is no client here. Put AccordProvider around the app.",
  );
});
