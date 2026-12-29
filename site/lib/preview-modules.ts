// Build-time derivation: per particle, the built component modules
// whose custom elements its markup uses, so each docs page loads only
// the element modules its previews need instead of the whole bundle.
//
// Tag -> defining module is read from the built component sources
// (registry/coss/<name>.ts), which register tags three ways:
// defineSlot("coss-…"), defineElement("coss-…"), and importing
// "@ui-sdk/web/<name>". For the last, tags come from that package's
// custom-elements.json manifest (tagName per module), which covers
// roots registered through variables ("tag: owner") that scanning
// dist sources for `tag:` literals misses. Several components may
// import the same UI SDK module, as composer.ts brings a popover for
// its suggestions: its tags belong to the component that imports the
// fewest, popover.ts there.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export type PreviewModuleDerivation = {
  modules: Record<string, string[]>;
  unknownTags: string[];
};

export function derivePreviewModules(options: {
  builtDir: string;
  particlesDir: string;
  cssParticlesDir: string;
  cemPath: string;
  entries: string[];
}): PreviewModuleDerivation {
  const { builtDir, particlesDir, cssParticlesDir, cemPath, entries } = options;
  const parsed: unknown = JSON.parse(readFileSync(cemPath, "utf8"));
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;
  if (!isRecord(parsed) || !Array.isArray(parsed.modules)) {
    throw new Error(
      `Expected a custom-elements.json with a modules list in ${cemPath}`,
    );
  }
  const cemTagsBySpec = new Map<string, Set<string>>();
  for (const mod of parsed.modules) {
    if (!isRecord(mod) || typeof mod.path !== "string") {
      throw new Error(`Expected a module with a path in ${cemPath}`);
    }
    const spec = path.basename(mod.path).replace(/\.js$/, "");
    const tags = cemTagsBySpec.get(spec) ?? new Set<string>();
    const declarations: unknown[] = Array.isArray(mod.declarations)
      ? mod.declarations
      : [];
    for (const decl of declarations) {
      if (isRecord(decl) && typeof decl.tagName === "string") {
        tags.add(decl.tagName);
      }
    }
    cemTagsBySpec.set(spec, tags);
  }

  const tagToModule = new Map<string, string>();
  const importersBySpec = new Map<
    string,
    { name: string; imports: number }[]
  >();
  for (const file of entries) {
    if (file === "define-slot.ts") continue;
    const moduleName = file.replace(/\.ts$/, "");
    const source = readFileSync(path.join(builtDir, file), "utf8");
    for (const match of source.matchAll(
      /define(?:Slot|Element)\(\s*"([^"]+)"/g,
    )) {
      tagToModule.set(match[1], moduleName);
    }
    const specs = [
      ...source.matchAll(/import\s+"@ui-sdk\/web\/([a-z0-9-]+)"/g),
    ].map((match) => match[1]);
    for (const spec of specs) {
      const importers = importersBySpec.get(spec) ?? [];
      importers.push({ name: moduleName, imports: specs.length });
      importersBySpec.set(spec, importers);
    }
  }
  for (const [spec, importers] of importersBySpec) {
    const [owner] = importers.sort(
      (a, b) =>
        a.imports - b.imports ||
        Number(b.name === spec) - Number(a.name === spec) ||
        a.name.localeCompare(b.name),
    );
    for (const tag of cemTagsBySpec.get(spec) ?? []) {
      tagToModule.set(tag, owner.name);
    }
  }

  const unknownTags = new Set<string>();
  function modulesForParticle(
    htmlParts: string[],
    scriptParts: string[],
  ): string[] {
    const modules = new Set<string>();
    for (const part of htmlParts) {
      for (const match of part.matchAll(/<([a-z][a-z0-9]*-[a-z0-9-]*)/g)) {
        const moduleName = tagToModule.get(match[1]);
        if (moduleName) modules.add(moduleName);
        else unknownTags.add(match[1]);
      }
    }
    // Tags a mount script creates from string literals: quoted tag
    // names, and markup inside template literals (for example
    // `<coss-group ...>` built as a string), which the quoted scan
    // cannot see.
    for (const part of scriptParts) {
      for (const match of part.matchAll(
        /["']([a-z][a-z0-9]*-[a-z0-9-]*)["']/g,
      )) {
        const moduleName = tagToModule.get(match[1]);
        if (moduleName) modules.add(moduleName);
      }
      for (const match of part.matchAll(/<([a-z][a-z0-9]*-[a-z0-9-]*)/g)) {
        const moduleName = tagToModule.get(match[1]);
        if (moduleName) modules.add(moduleName);
      }
    }
    return [...modules].sort((a, b) => a.localeCompare(b));
  }

  const modules: Record<string, string[]> = {};
  // Sorted, so the build is the same on every machine.
  for (const file of readdirSync(particlesDir).sort()) {
    if (!file.endsWith(".html")) continue;
    const name = file.replace(/\.html$/, "");
    const htmlParts = [readFileSync(path.join(particlesDir, file), "utf8")];
    const cssHtml = path.join(cssParticlesDir, `${name}.html`);
    if (existsSync(cssHtml)) {
      htmlParts.push(readFileSync(cssHtml, "utf8"));
    }
    const scriptParts: string[] = [];
    const scriptFile = path.join(particlesDir, `${name}.ts`);
    if (existsSync(scriptFile)) {
      scriptParts.push(readFileSync(scriptFile, "utf8"));
    }
    modules[name] = modulesForParticle(htmlParts, scriptParts);
  }

  return {
    modules,
    unknownTags: [...unknownTags].sort((a, b) => a.localeCompare(b)),
  };
}
