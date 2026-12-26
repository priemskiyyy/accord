import { AccordProvider } from "@priemskiyyy/accord/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createApp } from "@/app/createApp";
import { Folders } from "@/web/Folders";
import { Widget } from "@/web/Widget";

const PEOPLE = ["ada", "bob"];
const session = { person: "ada", tell: (_text: string) => {} };

const { client, queries } = createApp({
  url: "http://localhost:4600/api",
  who: () => session.person,
  say: (text) => {
    session.tell(text);
  },
});

export const App = () => {
  const [person, setPerson] = useState(session.person);
  const [told, setTold] = useState("");

  useEffect(() => {
    session.tell = setTold;
  }, []);

  return (
    <QueryClientProvider client={queries}>
      <AccordProvider client={client}>
        <header>
          <h1>Shop</h1>
          <label>
            Signed in as{" "}
            <select
              value={person}
              onChange={({ target }) => {
                // Everything in the cache is under the name of whoever asked, so nothing has to be cleared.
                session.person = target.value;
                setPerson(target.value);
              }}
            >
              {PEOPLE.map((one) => (
                <option key={one}>{one}</option>
              ))}
            </select>
          </label>
        </header>
        <main key={person}>
          {told === "" ? null : <p role="alert">{told}</p>}
          <Widget />
          <Folders />
        </main>
      </AccordProvider>
    </QueryClientProvider>
  );
};
