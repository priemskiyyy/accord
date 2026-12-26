import type { Guard } from "src/contract/types/Guard";
import type { Tree } from "src/contract/types/Tree";
import { findAt } from "src/contract/utils/findAt";
import { findHome } from "src/contract/utils/findHome";
import { list } from "src/contract/utils/list";
import { findNamesakes } from "src/server/findNamesakes";
import type { Prepared } from "src/server/types/internal/Prepared";
import type { RuntimeHalf } from "src/server/types/internal/RuntimeHalf";
import type { RuntimeHandler } from "src/server/types/internal/RuntimeHandler";
import type { RuntimeWork } from "src/server/types/internal/RuntimeWork";

/** Brings the contract together with what the server wrote, once and when it starts. The types refuse a gap, and this does for whoever got around them. */
export const prepare = <Place>(
  api: Tree,
  guards: { [name: string]: RuntimeHalf<Place> },
  work: RuntimeWork<RuntimeHandler<Place>>,
) => {
  const operations = list(api);
  const folders = operations.map(([path]) => findHome(path));

  const findHandler = (path: string) => {
    const handler = findAt<RuntimeHandler<Place>>(
      work,
      path.split("."),
      (one): one is RuntimeHandler<Place> => typeof one === "function",
    );

    if (handler === undefined) {
      throw new Error(`Accord: nobody does the work of "${path}".`);
    }

    return handler;
  };

  const findHalf = ({ name }: Guard, path: string) => {
    const half = guards[name];

    if (half === undefined) {
      throw new Error(`Accord: nobody wrote the guard "${name}" of "${path}".`);
    }

    return half;
  };

  findNamesakes(operations);

  return new Map(
    operations.map(([path, operation]): [string, Prepared<Place>] => {
      for (const folder of operation.from) {
        if (
          !folders.some((one) => one === folder || one.startsWith(`${folder}.`))
        ) {
          throw new Error(
            `Accord: "${path}" says from: ["${folder}"], and there is no such folder.`,
          );
        }
      }

      return [
        path,
        {
          path,
          operation,
          steps: operation.needs.flatMap((guard) => {
            if (guard.name === "anyone") {
              return [];
            }

            return [{ guard, half: findHalf(guard, path) }];
          }),
          handler: findHandler(path),
        },
      ];
    }),
  );
};
