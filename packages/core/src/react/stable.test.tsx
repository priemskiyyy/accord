// @vitest-environment jsdom

import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { createContext, use, useEffect, useState } from "react";
import { createRefs } from "src/client";
import type { ClientOptions } from "src/client";
import { AccordProvider, useOne, usePages, useSend } from "src/react";
import { api } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { createShopApp } from "src/shop/createShopApp.fixture";
import { wait } from "src/testing/store/wait";
import { afterEach, describe, expect, test } from "vitest";

const { folders, widget } = createRefs(api);
const a = { id: "folder_ada" };

const open = (options: Partial<ClientOptions<Api>> = {}) => {
  const shop = createShopApp();
  const asked: string[] = [];
  const net = { isHeld: false };
  let held: (() => void)[] = [];

  const phone = shop.createPhone({
    ...options,
    bend: (send) => async (url, init) => {
      asked.push(new URL(url).pathname);

      if (net.isHeld) {
        await new Promise<void>((go) => {
          held.push(go);
        });
      }

      return send(url, init);
    },
  });

  return {
    ...shop,
    ...phone,
    asked,
    net,
    free: () => {
      net.isHeld = false;

      for (const go of held) {
        go();
      }

      held = [];
    },
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={phone.queries}>
        <AccordProvider client={phone.client}>{children}</AccordProvider>
      </QueryClientProvider>
    ),
  };
};

const addQuotes = (
  { world }: Pick<ReturnType<typeof open>, "world">,
  count: number,
) => {
  for (let number = 0; number < count; number += 1) {
    world.quotes.push({
      id: `quote_${number}`,
      folder: a.id,
      text: `${number}`,
      mood: "calm",
    });
  }
};

/** Lets time go by in small steps, so that React draws everything that it wants to draw. */
const live = async () => {
  for (let step = 0; step < 30; step += 1) {
    await act(async () => wait(3));
  }
};

afterEach(cleanup);

describe("when somebody else signs in", () => {
  /** An app where only the header listens to the session. React draws nothing else again. */
  const openApp = (phone: ReturnType<typeof open>) => {
    const Session = createContext("ada");

    let signIn: (who: string) => void = () => {};

    const SessionProvider = ({ children }: { children: ReactNode }) => {
      const [who, setWho] = useState("ada");

      signIn = (next) => {
        phone.state.who = next;
        setWho(next);
      };

      return <Session value={who}>{children}</Session>;
    };

    const Widget = () => {
      const { status } = useOne(widget.get, {});

      return <p>{status}</p>;
    };

    const Header = () => {
      const who = use(Session);

      return (
        <header>
          <p>{who}</p>
          {who === "bob" ? <Widget /> : null}
        </header>
      );
    };

    const List = () => (
      <p data-testid="list">{JSON.stringify(useOne(folders.list, {}))}</p>
    );

    const { wrapper: Wrapper } = phone;

    render(
      <SessionProvider>
        <Wrapper>
          <Header />
          <List />
        </Wrapper>
      </SessionProvider>,
    );

    return { signIn: (who: string) => signIn(who) };
  };

  const see = () => screen.getByTestId("list").textContent;

  test("every screen knows it with the next question that anybody asks", async () => {
    const app = openApp(open());

    await waitFor(() => {
      expect(see()).toContain("folder_ada");
    });
    act(() => {
      app.signIn("bob");
    });
    await waitFor(() => {
      expect(see()).toContain("folder_bob");
    });
    expect(see()).not.toContain("folder_ada");
  });

  test("every screen knows it at once when the session says so", async () => {
    let tellAll = () => {};

    const phone = open({
      watchWho: (tell) => {
        tellAll = tell;

        return () => {};
      },
    });

    const { result } = renderHook(() => useOne(folders.list, {}), {
      wrapper: phone.wrapper,
    });

    await waitFor(() => {
      expect(result.current.status).toBe("ok");
    });
    phone.net.isHeld = true;
    phone.state.who = "bob";
    act(() => {
      tellAll();
    });
    expect(result.current.status).toBe("pending");
  });
});

describe("a function of a hook does not change for nothing", () => {
  test("`again`, `more` and the items of a long list", async () => {
    const phone = open();

    addQuotes(phone, 4);

    const { result, rerender } = renderHook(
      () => usePages(folders.quotes.list, a),
      { wrapper: phone.wrapper },
    );

    await waitFor(() => {
      expect(result.current.status).toBe("ok");
    });

    const before = result.current;

    rerender();
    expect(result.current.again).toBe(before.again);
    expect(result.current.more).toBe(before.more);
    expect(result.current).toHaveProperty(
      "value",
      expect.toSatisfy(
        (value: unknown) =>
          value === (before.status === "ok" ? before.value : null),
      ),
    );
  });

  test("so an effect that asks again asks once", async () => {
    const phone = open();
    const asked: Promise<void>[] = [];

    renderHook(
      () => {
        const { again } = useOne(folders.get, { id: "folder_none" });

        useEffect(() => {
          asked.push(again());
        }, [again]);
      },
      { wrapper: phone.wrapper },
    );

    await live();
    await Promise.all(asked);
    expect(phone.asked.length).toBeLessThan(4);
  });

  test("so an effect that saves a draft saves it once", async () => {
    const phone = open();
    const saved: Promise<unknown>[] = [];

    renderHook(
      () => {
        const save = useSend(folders.quotes.add);

        useEffect(() => {
          saved.push(save({ ...a, text: "Draft" }));
        }, [save]);
      },
      { wrapper: phone.wrapper },
    );

    await live();
    await Promise.all(saved);
    expect(
      phone.world.quotes.filter(({ text }) => text === "Draft"),
    ).toHaveLength(1);
  });
});

describe("more of a long list", () => {
  test("waits when the list is asked again because of a change, and nothing of it is lost", async () => {
    const phone = open();

    addQuotes(phone, 5);

    const { result } = renderHook(() => usePages(folders.quotes.list, a), {
      wrapper: phone.wrapper,
    });

    await waitFor(() => {
      expect(result.current.status).toBe("ok");
    });

    // Another device takes the first one away, and says so.
    phone.world.quotes.shift();
    phone.net.isHeld = true;
    act(() => {
      phone.client.heard({ path: "folders.quotes.add", isGone: false });
    });

    const { more } = result.current;

    // An impatient thumb.
    const going = Promise.all([more?.(), more?.()]);

    phone.free();
    await act(async () => going);

    await waitFor(() => {
      expect(result.current).toMatchObject({
        isOld: false,
        value: ["0", "1", "2", "3"].map((text) => ({ text })),
      });
    });
  });
});
