// The store on the D1 of Cloudflare, in its own runtime.
import { d1, schema } from "@priemskiyyy/accord-d1";
import type { D1Tx } from "@priemskiyyy/accord-d1";
import { Miniflare } from "miniflare";

const MAIN = "worker.mjs";

const miniflare = new Miniflare({
  workers: [
    {
      config: {
        name: "consumer",
        compatibilityDate: "2026-12-01",
        manifest: {
          mainModule: MAIN,
          modulesRoot: "/",
          modules: { [MAIN]: { type: "esm", contents: "export default {};" } },
        },
        env: { DB: { type: "d1", id: "DB" } },
      },
    },
  ],
});

const db = await miniflare.getD1Database("DB");

await db.exec(schema);
await db.exec("create table rows (text text not null)");

const store = d1({ db });

const write = (tx: D1Tx) => {
  tx.run(db.prepare("insert into rows values (?1)").bind("row"));
};

const go = () =>
  store.once({ key: "a", input: "1" }, async (tx) => {
    write(tx);

    return { http: 200, body: { status: "ok", value: "mine" } };
  });

const all = await Promise.all([go(), go()]);
const { results } = await db.prepare("select text from rows").all();

await miniflare.dispose();

const said = all.map(({ status }) => status).sort();

console.log(`${said.join(", ")} | ${results.length} row`);
