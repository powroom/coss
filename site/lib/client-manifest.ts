import { readFileSync } from "node:fs";
import path from "node:path";
import { previewGroupFile } from "./preview-group-file.ts";

// What Vite says it built for the browser (vite.client.config.ts).
type Chunk = {
  file: string;
  name?: string;
  isEntry?: boolean;
  imports?: string[];
  css?: string[];
};

const manifest = JSON.parse(
  readFileSync(
    path.join(
      import.meta.dirname,
      "../generated/client-dist/.vite/manifest.json",
    ),
    "utf8",
  ),
) as Record<string, Chunk>;

function findEntry(name: string): Chunk {
  const entry = Object.values(manifest).find(
    (chunk) => chunk.isEntry && chunk.name === name,
  );
  if (!entry) throw new Error(`The client build has no entry "${name}".`);
  return entry;
}

// A page runs one module: its layout's script, or with previews the page's own
// (buildPreviewGroups in scripts/generate-data.mjs), which starts with that.
export function pageEntry(script: string, previewGroup: string): string {
  return previewGroup ? `page-${previewGroupFile(previewGroup)}` : script;
}

export function entryFile(name: string): string {
  return `/${findEntry(name).file}`;
}

// A chunk and every chunk it imports, each once.
function importedChunks(entry: Chunk): Chunk[] {
  const chunks = new Set<Chunk>();
  const visit = (chunk: Chunk | undefined): void => {
    if (!chunk || chunks.has(chunk)) return;
    chunks.add(chunk);
    for (const key of chunk.imports ?? []) visit(manifest[key]);
  };
  visit(entry);
  return [...chunks];
}

// The stylesheets of an entry and of everything it imports (Vite's backend
// integration guide).
export function entryCss(name: string): string[] {
  const files = importedChunks(findEntry(name)).flatMap(
    (chunk) => chunk.css ?? [],
  );
  return [...new Set(files)].map((file) => `/${file}`);
}

// What a page adds to the stylesheets of the whole site.
export function pageCss(name: string): string[] {
  const site = entryCss("chrome");
  return entryCss(name).filter((href) => !site.includes(href));
}

export function entryPreloads(name: string): string[] {
  return importedChunks(findEntry(name)).map((chunk) => `/${chunk.file}`);
}
