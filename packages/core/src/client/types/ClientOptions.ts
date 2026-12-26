import type { ClientGuards } from "src/client/types/ClientGuards";
import type { ClientSettings } from "src/client/types/internal/ClientSettings";
import type { Needed } from "src/client/types/internal/Needed";
import type { WhoAndCache } from "src/client/types/internal/WhoAndCache";
import type { RefusedAnswers } from "src/client/types/RefusedAnswers";

/** What `createClient()` is told. */
export type ClientOptions<T> = ClientSettings &
  WhoAndCache &
  Needed<"guards", ClientGuards<T>> &
  Needed<"refused", RefusedAnswers<T>>;
