import {
  InfiniteQueryObserver,
  type QueryClient,
  QueryObserver,
} from "@tanstack/react-query";
import type { Client, Ref } from "src/client";
import type { AnyPages, AnyQuery, AskOf } from "src/index";
import { createOptions, createPagesOptions, view } from "src/tanstack";
import type { AskPagesOf } from "src/tanstack/types/AskPagesOf";
import { wait } from "src/testing/store/wait";

type Phone = { client: Client; queries: QueryClient };

/** Waits until nothing is on its way any more. */
export const quiet = async ({ queries }: Phone) => {
  do {
    await wait(1);
  } while (queries.isFetching() > 0);

  await wait(1);
};

/** Looks at a query as a screen does, without React. */
export const watch = async <O extends AnyQuery>(
  phone: Phone,
  ref: Ref<O>,
  input: AskOf<O>,
) => {
  const observer = new QueryObserver(
    phone.queries,
    createOptions(phone.client, ref, input),
  );

  const stop = observer.subscribe(() => {});

  await quiet(phone);

  return {
    stop,
    see: () => {
      const { data, error } = observer.getCurrentResult();

      return view<O>({ data, error });
    },
  };
};

export const watchPages = async <O extends AnyPages>(
  phone: Phone,
  ref: Ref<O>,
  input: AskPagesOf<O>,
) => {
  const observer = new InfiniteQueryObserver(
    phone.queries,
    createPagesOptions(phone.client, ref, input),
  );

  const stop = observer.subscribe(() => {});

  await quiet(phone);

  return {
    stop,
    more: async () => observer.fetchNextPage(),
    see: () => {
      const { data, error } = observer.getCurrentResult();
      const items = data?.pages.flatMap((page) => page.items);

      return view<O, unknown[]>({ data: items, error });
    },
  };
};
