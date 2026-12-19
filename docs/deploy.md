# Deploy

You need a Cloudflare account. The free plan is enough.

## Release

A push to `master` runs
[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml). It runs
`bun run check`, applies the pending D1 migrations to the remote database, then
deploys the Worker. A failed check or migration stops the run before the next
step. Two pushes never deploy at once, and a running deploy is never cancelled.

Set this once, in the repository's Settings, under Secrets and variables, then
Actions:

| Kind     | Name                    | Value                                        |
| -------- | ----------------------- | -------------------------------------------- |
| Secret   | `CLOUDFLARE_API_TOKEN`  | An account API token, described below.       |
| Variable | `CLOUDFLARE_ACCOUNT_ID` | The account id, on the Workers & Pages page. |

Create the token on the Account API tokens page of the Cloudflare dashboard:
Create Token, then a custom token. Give it three permissions, all on the
account: Workers Scripts Edit, D1 Edit and Workers R2 Storage Edit. Limit the
resources to your account.

Before the deploy, the workflow creates the R2 bucket `tasks-files`, which holds
the files attached to notes, when it does not exist yet. R2 must be enabled on
the account once, in the dashboard.

[`cloudflare.config.ts`](../cloudflare.config.ts) declares the Worker, its
domain and its bindings, the D1 database id included. The `cf` CLI reads it:
`cf build` builds, `cf deploy --prebuilt` uploads. A deploy keeps the Worker's
existing secrets.

Before the migration, the step "Print the rollback bookmark" writes the output
of `bun run db:bookmark` (`cf d1 time-travel get-bookmark`) to the log. Its
bookmark is the database as it was before the release. Restore the database with
it. Redeploy the earlier commit to roll the Worker back:

```sh
bunx cf d1 time-travel restore <database-id> --bookmark=<bookmark>
```

## First-time setup

Run these steps by hand once, before the first push to `master` can deploy.

1. Sign in with the `cf` CLI. It opens a browser to authorize your account:

   ```sh
   bunx cf auth login
   ```

2. Create the database. Put the id it prints in `cloudflare.config.ts` (the `DB`
   binding) and in the `db:migrate:remote` and `db:bookmark` scripts of
   `package.json`:

   ```sh
   bunx cf d1 create --name tasks
   ```

3. Apply the migrations and deploy. The first deploy on an account asks you to
   register the workers.dev `<subdomain>`, which the workflow cannot answer:

   ```sh
   bun run db:migrate:remote
   bun run deploy
   ```

4. Set the secrets. Each command asks for the value (see
   [Secrets](../README.md#secrets)). Make a Web application client in Google
   Cloud first, with `https://<host>/auth/google/callback` as its redirect URI:

   ```sh
   bunx cf workers secrets update SESSION_SECRET --worker tasks
   bunx cf workers secrets update GOOGLE_CLIENT_ID --worker tasks
   bunx cf workers secrets update GOOGLE_CLIENT_SECRET --worker tasks
   ```

`workersDev` is on, so the Worker answers at
`https://tasks.<subdomain>.workers.dev`. `cf deploy` prints the address after
the deploy. Sign up there with Google. Each person gets a personal workspace,
and owners add others from Ajustes. That address is the `TASKS_URL` of the
script.

Deploying over a database that already holds cards keeps them. Run steps 3
and 4. Before the first deploy of the workspace migration (`0005`), note the D1
time-travel bookmark the CI prints, so a bad migration can be undone.
