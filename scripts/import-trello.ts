import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { mapTrelloExport, ownerKeyOf, toSql, type Owner } from "../src/import/trello";
import { executeStatements } from "./d1";

const USAGE =
  "Usage: bun run import:trello <export.json> (--email <email> | --workspace <id>) [--apply local|remote]";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { apply: { type: "string" }, email: { type: "string" }, workspace: { type: "string" } },
});
const [path] = positionals;

if (
  !path ||
  Boolean(values.email) === Boolean(values.workspace) ||
  (values.apply !== undefined && values.apply !== "local" && values.apply !== "remote")
) {
  console.error(USAGE);
  process.exit(2);
}

const owner: Owner = values.email ? { email: values.email } : { id: values.workspace! };
const cards = await mapTrelloExport(JSON.parse(readFileSync(path, "utf8")), ownerKeyOf(owner));
const sql = toSql(cards, owner);

if (!values.apply) {
  console.log(sql);
  process.exit(0);
}

executeStatements(sql.split("\n"), {
  remote: values.apply === "remote",
  state: process.env.TASKS_STATE,
});
console.error(`Imported ${cards.length} cards (${values.apply}).`);
