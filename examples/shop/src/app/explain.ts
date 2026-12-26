import type { Every } from "@priemskiyyy/accord";
import type { Said } from "@priemskiyyy/accord/client";
import { match } from "ts-pattern";
import type { Api } from "@/api/api";

/** Everything that can go wrong anywhere in the shop. */
type Problem = Exclude<Said<Every<Api>>, { status: "ok" }>;

const explainStop = ({ why }: Extract<Problem, { status: "stopped" }>) =>
  match(why)
    .with("offline", () => "There is no connection.")
    .with("broken", () => "Something is broken here. We know about it.")
    .with("unknown", () => "This app is too old to understand the answer.")
    .with("answered", () => "")
    .exhaustive();

/** What people read. A failure that somebody adds to the contract does not compile here until it has words. */
export const explain = (problem: Problem) =>
  match(problem)
    .with({ status: "folderNotFound" }, () => "This folder is gone.")
    .with(
      { status: "folderLimit" },
      ({ most }) => `You cannot have more than ${most} folders.`,
    )
    .with(
      { status: "limited" },
      ({ until }) =>
        `That was a lot. Go on at ${new Date(until).toLocaleTimeString()}.`,
    )
    .with({ status: "tookTooLong" }, () => "That took too long. Try it again.")
    .with({ status: "underWay" }, () => "That is on its way already.")
    .with({ status: "keyReused" }, () => "That was something else before.")
    .with(
      { status: "invalid" },
      ({ fields }) => `Please look at: ${Object.keys(fields).join(", ")}.`,
    )
    .with({ status: "stopped" }, explainStop)
    .exhaustive();
