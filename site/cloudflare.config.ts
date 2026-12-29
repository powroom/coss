import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./worker.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "coss-wc-site",
    entrypoint,
    compatibilityDate: "2026-12-18",
    domains: ["coss.pow.quest"],
    assets: {
      notFoundHandling: "404-page",
      runWorkerFirst: ["/particles"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
