import { useState } from "react";

export const AddForm = ({
  label,
  isSending,
  add,
}: {
  label: string;
  isSending: boolean;
  /** Gives back what to say when it did not go well. */
  add: (text: string) => Promise<string | null>;
}) => {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();

        const said = await add(text);

        setProblem(said);

        if (said === null) {
          setText("");
        }
      }}
    >
      <input
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={({ target }) => {
          setText(target.value);
        }}
      />
      <button type="submit" disabled={isSending}>
        Add
      </button>
      {problem === null ? null : <p role="alert">{problem}</p>}
    </form>
  );
};
