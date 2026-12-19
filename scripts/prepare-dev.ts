import { copyFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { DATABASE_ID, executeStatements } from "./d1";
import { DEV_ACCOUNT } from "./dev-account";

if (!existsSync(".dev.vars")) {
  copyFileSync(".dev.vars.example", ".dev.vars");
  console.log("Created .dev.vars from .dev.vars.example.");
}

const state = process.env.TASKS_STATE ?? ".cloudflare/state";
const migrate = spawnSync(
  "bunx",
  ["cf", "d1", "migrations", "apply", DATABASE_ID, "--dir", "drizzle", "--local", "--persist-to", state],
  { stdio: "inherit" },
);
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

// Local development uses a fixed account with its personal workspace, made once;
// the tests sign in as it with a forged cookie.
const { id, email, name } = DEV_ACCOUNT;
executeStatements(
  [
    `INSERT INTO users (id, email, name) VALUES ('${id}', '${email}', '${name}') ON CONFLICT DO NOTHING`,
    `INSERT INTO workspaces (id, name, created_at) VALUES ('${id}', '${name}', unixepoch()) ON CONFLICT DO NOTHING`,
    `INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('${id}', '${id}', 'owner') ON CONFLICT DO NOTHING`,
  ],
  { remote: false, state },
);
console.log(`The local account is ${email}.`);
