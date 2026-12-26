import type { OutputOf } from "@priemskiyyy/accord";
import { useState } from "react";
import type { Api } from "@/api/api";
import { useFoldersDelete } from "@/api/hooks/useFoldersDelete";
import { useFoldersRename } from "@/api/hooks/useFoldersRename";
import { explain } from "@/app/explain";

type Problem = Parameters<typeof explain>[0];

export const Folder = ({
  folder: { id, name },
  open,
}: {
  folder: OutputOf<Api["folders"]["get"]>;
  open: (id: string) => void;
}) => {
  const rename = useFoldersRename();
  const remove = useFoldersDelete();
  const [problem, setProblem] = useState<Problem | null>(null);

  const save = async (text: string) => {
    if (text === name) {
      return;
    }

    // It is in the list at once, and goes back when the server refuses.
    const said = await rename({ id, name: text });

    setProblem(said.status === "ok" ? null : said);
  };

  return (
    <li>
      <input
        key={name}
        aria-label={`Name of ${name}`}
        defaultValue={name}
        onBlur={async ({ target }) => save(target.value)}
        onKeyDown={({ key, currentTarget }) => {
          if (key === "Enter") {
            currentTarget.blur();
          }
        }}
      />
      <button
        type="button"
        onClick={() => {
          open(id);
        }}
      >
        Open {name}
      </button>
      <button
        type="button"
        disabled={remove.isSending}
        onClick={async () => {
          const said = await remove({ id });

          setProblem(said.status === "ok" ? null : said);
        }}
      >
        Delete {name}
      </button>
      {problem === null ? null : <p role="alert">{explain(problem)}</p>}
    </li>
  );
};
