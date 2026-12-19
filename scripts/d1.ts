import { spawnSync } from "node:child_process";
import config from "../cloudflare.config";

export type Target = { remote: boolean; state?: string };

/** The id `cf d1` takes. It has no binding names, so cloudflare.config.ts is where the id lives. */
export const DATABASE_ID: string = config.worker.env.DB.id ?? fail("DB has no id");

function fail(message: string): never {
  throw new Error(message);
}

/** `cf d1` arguments for a local state directory or the remote database. */
export const targetArgs = ({ remote, state }: Target): string[] =>
  remote ? [] : ["--local", ...(state ? ["--persist-to", state] : [])];

/**
 * Runs each statement as its own batch entry, in chunks that keep every
 * command line under the argument size limit. Statements are idempotent
 * (`ON CONFLICT DO NOTHING`), so a failed chunk can be rerun whole. A
 * statement must not use `RETURNING`: the local D1 fails a batch that leaves a
 * returning statement unread (`SQLITE_BUSY`, savepoint).
 */
export function executeStatements(statements: string[], target: Target, chunk = 50): void {
  for (let i = 0; i < statements.length; i += chunk) {
    const batch = JSON.stringify(statements.slice(i, i + chunk).map((sql) => ({ sql })));
    const run = spawnSync("bunx", ["cf", "d1", "raw", DATABASE_ID, ...targetArgs(target), "--batch", batch], {
      stdio: ["ignore", "ignore", "inherit"],
    });
    if (run.status !== 0) process.exit(run.status ?? 1);
  }
}
