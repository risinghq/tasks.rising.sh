import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "tasks",
    compatibilityDate: "2026-10-01",
    entrypoint: "src/worker/index.ts",
    domains: ["tasks.rising.sh"],
    workersDev: true,
    observability: { enabled: true, redactQueryString: true, issues: { enabled: true } },
    // The worker answers every request first, so it can check the session
    // before a page or file leaves the edge. Unknown paths fall back to the
    // single-page app.
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: true },
    env: {
      ASSETS: bindings.assets(),
      SESSION_SECRET: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      DB: bindings.d1({ name: "tasks", id: "2c89b894-b5bf-42f6-95de-cc43f22ec184" }),
      // Notes store their files in this bucket.
      FILES: bindings.r2({ name: "tasks-files" }),
    },
  },
});
