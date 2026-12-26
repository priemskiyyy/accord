import { match } from "ts-pattern";
import { useFoldersQuotesAdd } from "@/api/hooks/useFoldersQuotesAdd";
import { useFoldersQuotesList } from "@/api/hooks/useFoldersQuotesList";
import { explain } from "@/app/explain";
import { AddForm } from "@/web/AddForm";

/** An older app reads a mood that it does not know as `unknown`. */
const FACES = { calm: "calm", brave: "brave", unknown: "a new mood" };

export const Quotes = ({ id }: { id: string }) => {
  const quotes = useFoldersQuotesList({ id });
  const add = useFoldersQuotesAdd();

  return (
    <section aria-label="Quotes">
      <h2>Quotes</h2>
      <AddForm
        label="New quote"
        isSending={add.isSending}
        add={async (text) => {
          const said = await add({ id, text });

          if (said.status !== "ok") {
            return explain(said);
          }

          return null;
        }}
      />
      {match(quotes)
        .with({ status: "pending" }, () => <p>Loading.</p>)
        .with({ status: "ok" }, ({ value, more }) => (
          <>
            <ul>
              {value.map((quote) => (
                <li key={quote.id}>
                  <span>{quote.text}</span>
                  <small>{FACES[quote.mood]}</small>
                </li>
              ))}
            </ul>
            {more === undefined ? null : (
              <button type="button" onClick={more}>
                More
              </button>
            )}
          </>
        ))
        .otherwise((problem) => (
          <p role="alert">{explain(problem)}</p>
        ))}
    </section>
  );
};
