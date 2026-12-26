import { useState } from "react";
import { match } from "ts-pattern";
import { useFoldersCreate } from "@/api/hooks/useFoldersCreate";
import { useFoldersList } from "@/api/hooks/useFoldersList";
import { explain } from "@/app/explain";
import { AddForm } from "@/web/AddForm";
import { Folder } from "@/web/Folder";
import { Quotes } from "@/web/Quotes";

export const Folders = () => {
  const folders = useFoldersList();
  const create = useFoldersCreate();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section aria-label="Folders">
      <AddForm
        label="New folder"
        isSending={create.isSending}
        add={async (name) => {
          const said = await create({ name });

          if (said.status !== "ok") {
            return explain(said);
          }

          return null;
        }}
      />
      {match(folders)
        .with({ status: "pending" }, () => <p>Loading.</p>)
        .with({ status: "ok" }, ({ value, isOld }) => (
          <>
            {isOld ? <p role="alert">This is from before.</p> : null}
            <ul>
              {value.map((folder) => (
                <Folder key={folder.id} folder={folder} open={setOpen} />
              ))}
            </ul>
          </>
        ))
        .otherwise((problem) => (
          <p role="alert">{explain(problem)}</p>
        ))}
      {open === null ? null : <Quotes key={open} id={open} />}
    </section>
  );
};
