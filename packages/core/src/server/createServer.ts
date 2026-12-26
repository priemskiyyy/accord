import type { Answer } from "src/contract/types/Answer";
import type { Asked } from "src/contract/types/Asked";
import type { Tree } from "src/contract/types/Tree";
import { answerOne } from "src/server/answerOne";
import { createBroken } from "src/server/createBroken";
import { findUnwritten } from "src/server/findUnwritten";
import { prepare } from "src/server/prepare";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";
import type { RuntimeHalf } from "src/server/types/internal/RuntimeHalf";
import type { RuntimeHandler } from "src/server/types/internal/RuntimeHandler";
import type { RuntimeWork } from "src/server/types/internal/RuntimeWork";
import type { Sealed } from "src/server/types/internal/Sealed";
import type { Report } from "src/server/types/Report";
import type { Saved } from "src/server/types/Saved";

/** What every kind of server is made of. The order of the guards, and what may leave, is decided here and nowhere else. */
export const createServer = <Place>(
  api: Tree,
  {
    guards,
    work,
    report,
    changed,
  }: {
    guards: { [name: string]: RuntimeHalf<Place> };
    work: RuntimeWork<RuntimeHandler<Place>>;
    report: Report;
    changed: (
      saved: Omit<Saved<Tree>, "given"> & { given: RuntimeGives },
      place: Place,
    ) => Promise<void> | void;
  },
) => {
  const prepared = prepare(api, guards, work);

  return async (path: string, asked: Asked, place: Place): Promise<Answer> => {
    const one = prepared.get(path);

    if (one === undefined) {
      return { http: 404, body: { status: "unknown" } };
    }

    const { kind, holds } = one.operation;
    const reportBreak = (error: unknown) => createBroken(report, error, path);

    const leave = (sealed: Sealed) => {
      if (!sealed.isSealed) {
        return reportBreak(sealed.error);
      }

      const problem = findUnwritten(sealed.answer.body);

      if (problem !== null) {
        return reportBreak(problem);
      }

      return sealed.answer;
    };

    const saved = async (given: RuntimeGives) => {
      if (kind === "query") {
        return;
      }

      try {
        await changed({ path, isGone: holds?.as === "gone", given }, place);
      } catch (error) {
        // It is saved. Whoever was not told finds out later, and the client must not hear that it went wrong.
        reportBreak(error);
      }
    };

    try {
      return await answerOne(one, asked, { leave, saved }, place);
    } catch (error) {
      return reportBreak(error);
    }
  };
};
