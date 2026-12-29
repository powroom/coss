// The browser code. scripts/build.mjs runs it before the pages are rendered.
import { globSync } from "node:fs";
import path from "node:path";
import { defineConfig, type Rolldown } from "vite-plus";

// The pages with previews, each with a module of its own (buildPreviewGroups in
// scripts/generate-data.mjs).
const previewPages = Object.fromEntries(
  globSync("generated/pages/*.ts", { cwd: import.meta.dirname }).map((file) => [
    `page-${path.basename(file, ".ts")}`,
    path.resolve(import.meta.dirname, file),
  ]),
);

// The site's own script and everything it imports.
let siteModuleIds: Set<string> | undefined;
function siteModules(ctx: Rolldown.ChunkingContext): Set<string> {
  if (siteModuleIds) return siteModuleIds;
  const ids = new Set<string>();
  const visit = (id: string): void => {
    if (ids.has(id)) return;
    ids.add(id);
    ctx.getModuleInfo(id)?.importedIds.forEach(visit);
  };
  visit(path.resolve(import.meta.dirname, "client/chrome.ts"));
  siteModuleIds = ids;
  return ids;
}

export default defineConfig({
  resolve: {
    alias: {
      "@generated": path.resolve(import.meta.dirname, "generated"),
      "@repo": path.resolve(import.meta.dirname, ".."),
    },
  },
  build: {
    outDir: "generated/client-dist",
    emptyOutDir: true,
    manifest: true,
    sourcemap: false,
    assetsDir: "assets",
    rolldownOptions: {
      input: {
        chrome: path.resolve(import.meta.dirname, "client/chrome.ts"),
        docs: path.resolve(import.meta.dirname, "client/docs.ts"),
        home: path.resolve(import.meta.dirname, "client/home.ts"),
        particles: path.resolve(import.meta.dirname, "client/particles.ts"),
        ...previewPages,
      },
      output: {
        // Elements are defined in the order they are imported: a toolbar, say,
        // before the toggles that join it.
        strictExecutionOrder: true,
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
        codeSplitting: {
          // What every page loads is one file. Rolldown splits the rest by the
          // pages that use it.
          groups: [
            {
              name: (id, ctx) => (siteModules(ctx).has(id) ? "site" : null),
              debugName: "site",
            },
          ],
        },
      },
    },
  },
});
