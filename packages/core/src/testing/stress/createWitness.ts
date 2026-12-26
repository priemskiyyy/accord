import { isNewer } from "src/contract/utils/isNewer";
import { cut } from "src/testing/attack/cut";
import { isSame } from "src/testing/attack/isSame";
import type { Fields } from "src/testing/mock/types/Fields";
import type { Seen } from "src/testing/stress/types/Seen";

const toName = (...parts: unknown[]) => JSON.stringify(parts);

const isAlike = (one: Fields, other: Fields) =>
  Object.keys(one).every(
    (field) => !(field in other) || isSame(one[field], other[field]),
  );

/** As many as one device can have asked for at the same moment, and more. */
const KEPT = 20;

/** Remembers every thing that anybody has seen, and says when two answers cannot both be true. */
export const createWitness = (say: (text: string) => void) => {
  const all = new Map<string, Seen & { who: string; isShared: boolean }>();
  const versions = new Map<string, Fields>();
  const latest = new Map<string, { version: unknown; at: number }[]>();
  const gone = new Set<unknown>();
  let seen = 0;

  const compareVersions = (seen: Seen, version: unknown) => {
    const { kind, id, path, fields } = seen;
    const place = toName(kind, id, version);
    const before = versions.get(place);

    versions.set(place, { ...before, ...fields });

    if (before !== undefined && !isAlike(before, fields)) {
      say(
        `${path}: two answers have the same version of ${cut(id)}, and say something else. One of two writes was lost, or a change does not make the version grow`,
      );
    }
  };

  const compareTimes = (
    { kind, id, path }: Seen,
    {
      version,
      device,
      asked,
    }: { version: unknown; device: number; asked: number },
  ) => {
    const place = toName(device, kind, id);
    const before = latest.get(place) ?? [];
    const known = before.filter(({ at }) => at <= asked).at(-1);

    if (isNewer(known?.version, version)) {
      say(
        `${path}: an older one came after a newer one, to the same device. A copy is behind, or two writes went past each other`,
      );
    }

    if (!isNewer(before.at(-1)?.version, version)) {
      seen += 1;
      latest.set(place, [...before.slice(-KEPT), { version, at: seen }]);
    }
  };

  return {
    /** What was seen before this moment is known to whoever asks now. Two answers to questions of the same moment may go past each other. */
    look: () => seen,
    /** Somebody wants this one gone, whatever comes of it. */
    drop: (id: unknown) => {
      gone.add(id);
    },
    see: (
      thing: Seen,
      {
        who,
        device,
        asked,
        version,
        isShared,
      }: {
        who: string;
        device: number;
        /** What `look` said when the question was asked. */
        asked: number;
        version: string | null;
        isShared: boolean;
      },
    ) => {
      const place = toName(thing.kind, thing.id);
      const before = all.get(place);

      // Once it stood in a list for everybody, it is nobody's.
      const isPublic = isShared || before?.isShared === true;

      if (before !== undefined && before.who !== who && !isPublic) {
        say(
          `${thing.path}: both people see the ${thing.kind} ${cut(thing.id)}. If it belongs to both, name the operation in \`shared\``,
        );
      }

      all.set(place, {
        ...thing,
        who,
        isShared: isPublic,
        from: [...(before?.from ?? []), ...thing.from],
        fields: { ...before?.fields, ...thing.fields },
      });

      if (version !== null) {
        compareVersions(thing, thing.fields[version]);
        compareTimes(thing, { version: thing.fields[version], device, asked });
      }
    },
    /** The things of a kind that somebody has seen, and that nobody wanted gone. */
    list: (who: string, kind: string) =>
      [...all.values()].filter(
        (one) => one.who === who && one.kind === kind && !gone.has(one.id),
      ),
    /** The things of a kind that only somebody else has seen. */
    listStrange: (who: string, kind: string) =>
      [...all.values()].filter(
        (one) =>
          one.who !== who &&
          one.kind === kind &&
          !one.isShared &&
          !gone.has(one.id),
      ),
    isGone: (id: unknown) => gone.has(id),
  };
};
