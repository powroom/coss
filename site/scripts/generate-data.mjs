// Generates the data the site renders from: preview data, highlighted
// code, search index, nav, particles meta and code, sitemap and raw
// markdown. Outputs land in generated/.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import matter from "gray-matter";
import { previewGroupFile } from "../lib/preview-group-file.ts";
import { derivePreviewModules } from "../lib/preview-modules.ts";
import {
  codeBlock,
  createParticleHelpers,
  docUrlFor,
  extractToc,
  findTags,
  readJson,
  slugToName,
} from "./generate-shared.mjs";
import { particles } from "../../meta/registry-particles.ts";
import { startHighlighter } from "../lib/highlight-code.ts";
import { particleCategories, searchField } from "../lib/particles-search.ts";
import { createPrebinder } from "./prebind.mjs";

const siteRoot = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(siteRoot, "..");
const builtDir = path.join(repoRoot, "registry/coss");
const cssParticlesDir = path.join(builtDir, "particles-css");
const particlesDir = path.join(repoRoot, "particles");
const contentDocsDir = path.join(siteRoot, "src/content/docs");
const generatedDir = path.join(siteRoot, "generated");
const publicGenDir = path.join(generatedDir, "public");
// Served as /data: what the pages fetch by a fixed name.
const dataDir = path.join(generatedDir, "data");

let prebindImpl = null;
const {
  cssParticleNames,
  particleCodeBlocks,
  particleCssVariant,
  previewData,
  prebindParticle,
} = createParticleHelpers({
  particlesDir,
  cssParticlesDir,
  particles,
  prebindParticle: (name, html, variant) => {
    if (!prebindImpl) {
      throw new Error("prebind capture used before initialization");
    }
    return prebindImpl(name, html, variant);
  },
});

const rawSiteUrl = process.env.COSS_WC_URL;
if (!rawSiteUrl) {
  throw new Error(
    "Set COSS_WC_URL to the site's URL (the same value the repository root build uses).",
  );
}
const siteUrl = rawSiteUrl.replace(/\/+$/, "");
new URL(siteUrl);

for (const file of [
  path.join(builtDir, "theme.css"),
  path.join(repoRoot, "public/r"),
]) {
  if (existsSync(file)) continue;
  throw new Error(
    `${file} is missing. Run the repository root build first: ` +
      `COSS_WC_URL=${siteUrl} bun run build`,
  );
}

let docsDataCache = null;

function buildNavGroups(docs) {
  const rootMeta = readJson(path.join(contentDocsDir, "meta.json"));
  const groups = [];
  for (const page of rootMeta.pages) {
    const dir = path.join(contentDocsDir, page);
    const meta = readJson(path.join(dir, "meta.json"));
    const groupName = meta.title ?? page;
    const items = [];
    for (const entry of meta.pages) {
      const linkMatch = entry.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        items.push({ name: linkMatch[1], url: linkMatch[2], external: true });
        continue;
      }
      const url =
        page === "(root)"
          ? entry === "index"
            ? "/docs"
            : `/docs/${entry}`
          : `/docs/${page}/${entry}`;
      items.push({ name: docs[url]?.title ?? slugToName(entry), url });
    }
    groups.push({ name: groupName, items });
  }
  return groups;
}

async function buildDocsData() {
  const relFiles = [];
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), rel);
      else if (entry.isFile() && entry.name.endsWith(".mdx"))
        relFiles.push(rel);
    }
  };
  walk(contentDocsDir, "");

  const docs = {};
  for (const rel of relFiles) {
    const raw = readFileSync(path.join(contentDocsDir, rel), "utf8");
    const parsed = matter(raw);
    const data = parsed.data;
    const url = docUrlFor(rel);
    const body = parsed.content;

    const previews = {};
    for (const attrs of findTags(body, "ComponentPreview")) {
      const name = attrs.name;
      if (name && !(name in previews)) previews[name] = await previewData(name);
    }

    const sources = {};
    for (const attrs of findTags(body, "ComponentSource")) {
      const src = attrs.src;
      if (!src || src in sources) continue;
      if (!src.startsWith("wc/generated/source/")) {
        throw new Error(
          `ComponentSource src must start with wc/generated/source/: ${src}`,
        );
      }
      const sourcePath = path.join(
        generatedDir,
        "source",
        src.slice("wc/generated/source/".length),
      );
      const code = readFileSync(sourcePath, "utf8");
      const title = attrs.title;
      const language = attrs.language ?? title?.split(".").pop() ?? "tsx";
      sources[src] = await codeBlock(code, language, title ?? src);
    }

    docs[url] = {
      url,
      title: data.title ?? url,
      description: data.description,
      links: data.links,
      raw,
      toc: extractToc(body),
      previews,
      sources,
    };
  }
  docsDataCache = docs;

  const navGroups = buildNavGroups(docs);
  // The search dialog lists the sidebar's pages, group by group, as
  // coss's command menu does with its page tree.
  const searchEntries = navGroups.flatMap((group) =>
    group.items
      .filter((item) => !item.external)
      .map((item) => {
        const isComponent = item.url.startsWith("/docs/components/");
        return {
          label: item.name,
          url: item.url,
          group: group.name,
          isComponent,
          keywords: isComponent ? ["component"] : undefined,
        };
      }),
  );
  writeFileSync(
    path.join(dataDir, "search.json"),
    JSON.stringify({
      entries: searchEntries,
      // Matches NAV_ITEMS in eleventy.config.mjs.
      navItems: [
        { href: "/docs", label: "Docs" },
        { href: "/particles", label: "Particles" },
      ],
    }),
  );
  writeFileSync(
    path.join(generatedDir, "docs-data.json"),
    JSON.stringify(docs),
  );
  writeFileSync(
    path.join(generatedDir, "nav-data.json"),
    JSON.stringify({ navGroups }),
  );

  const componentSlugs = readJson(
    path.join(contentDocsDir, "components/meta.json"),
  ).pages;
  const categories = componentSlugs.map((slug) => ({
    slug,
    name: slugToName(slug),
    description: docs[`/docs/components/${slug}`]?.description,
  }));
  writeFileSync(
    path.join(generatedDir, "categories-data.json"),
    JSON.stringify(categories),
  );
}

// The gallery's index (names and filters, bundled with its script), the
// preview markup of each category and the code of each particle.
async function buildParticlesData() {
  const index = [];
  const markup = new Map();
  const codeDir = path.join(dataDir, "particles-code");
  mkdirSync(codeDir, { recursive: true });
  let withCode = 0;
  for (const particle of particles) {
    const htmlFile = path.join(particlesDir, `${particle.name}.html`);
    const rawHtml = existsSync(htmlFile)
      ? readFileSync(htmlFile, "utf8")
      : null;
    const html = rawHtml
      ? await prebindParticle(particle.name, rawHtml, "tailwind")
      : null;
    const cssVariant = await particleCssVariant(particle.name);
    const categories = [...(particle.categories ?? [])];
    index.push({
      name: particle.name,
      description: particle.description ?? "",
      categories,
      registryDependencies: particle.registryDependencies,
      meta: particle.meta,
      css: Boolean(cssVariant),
    });
    for (const category of categories) {
      if (!markup.has(category)) markup.set(category, {});
      markup.get(category)[particle.name] = {
        html,
        cssHtml: cssVariant?.html ?? null,
        cssText: cssVariant?.css ?? null,
      };
    }
    const blocks = await particleCodeBlocks(particle.name);
    if (blocks) {
      writeFileSync(
        path.join(codeDir, `${particle.name}.json`),
        JSON.stringify(blocks),
      );
      withCode++;
    }
    if (cssVariant) {
      const cssBlocks = await particleCodeBlocks(particle.name, "css");
      if (cssBlocks) {
        writeFileSync(
          path.join(codeDir, `${particle.name}-css.json`),
          JSON.stringify(cssBlocks),
        );
      }
    }
  }
  writeFileSync(
    path.join(generatedDir, "particles-index.json"),
    JSON.stringify(index),
  );
  // The gallery's search field, bound with the filter of each of its pages.
  const search = {};
  for (const tag of ["", ...particleCategories(index)]) {
    const html = searchField(index, tag ? [tag] : []);
    search[tag] = await prebindImpl("particles-search", html, tag);
  }
  writeFileSync(
    path.join(generatedDir, "particles-search.json"),
    JSON.stringify(search),
  );
  const markupDir = path.join(dataDir, "particles");
  mkdirSync(markupDir, { recursive: true });
  for (const [category, entries] of markup) {
    writeFileSync(
      path.join(markupDir, `${previewGroupFile(category)}.json`),
      JSON.stringify(entries),
    );
  }
  console.log(
    `coss-wc site: ${index.length} particle entries, ${withCode} with code`,
  );
}

// Two modules per docs page and gallery category. previews/ has the elements
// its previews use and the previews' own scripts. pages/ is all the page runs:
// its layout's script, then those previews. An element renders as soon as it
// is defined, a script sets the state it starts from, and one button can belong
// to two elements (a toggle in a tooltip trigger). In one module they all run
// in one step, and no frame shows one without the other.
function buildPreviewGroups(previewModules, scripts) {
  const docs = new Map();
  const categories = new Map();
  for (const doc of Object.values(docsDataCache)) {
    const names = Object.keys(doc.previews);
    if (names.length) docs.set(doc.url, names);
  }
  for (const particle of particles) {
    for (const category of particle.categories ?? []) {
      categories.set(category, [
        ...(categories.get(category) ?? []),
        particle.name,
      ]);
    }
  }
  const dir = path.join(generatedDir, "previews");
  const pagesDir = path.join(generatedDir, "pages");
  for (const each of [dir, pagesDir]) {
    rmSync(each, { recursive: true, force: true });
    mkdirSync(each, { recursive: true });
  }
  for (const [group, names] of [...docs, ...categories]) {
    const elements = [
      ...new Set(names.flatMap((name) => previewModules[name] ?? [])),
    ].sort((a, b) => a.localeCompare(b));
    const own = names.filter((name) => scripts.includes(name));
    writeFileSync(
      path.join(dir, `${previewGroupFile(group)}.ts`),
      [
        ...elements.map((name) => `import "../elements/${name}";`),
        ...own.map(
          (name, i) =>
            `import { mount as mount${i} } from "../../../particles/${name}";`,
        ),
        "export const scripts = {",
        ...own.map((name, i) => `  ${JSON.stringify(name)}: mount${i},`),
        "};",
        "",
      ].join("\n"),
    );
    writeFileSync(
      path.join(pagesDir, `${previewGroupFile(group)}.ts`),
      [
        `import "../../client/${docs.has(group) ? "docs" : "particles"}";`,
        `import { startPage } from "../../client/wc-preview";`,
        `import { scripts } from "../previews/${previewGroupFile(group)}";`,
        "startPage(scripts);",
        "",
      ].join("\n"),
    );
  }
  // The gallery adds other categories to the page it is on.
  writeFileSync(
    path.join(generatedDir, "preview-groups.ts"),
    `export const previewGroups = {\n${[...categories.keys()]
      .map(
        (group) =>
          `  ${JSON.stringify(group)}: () => import("./previews/${previewGroupFile(group)}"),`,
      )
      .join("\n")}\n};\n`,
  );
}

function buildSitemapAndRaw() {
  const docs = docsDataCache ?? {};
  const urls = [
    siteUrl,
    `${siteUrl}/particles`,
    ...Object.keys(docs).map((url) => `${siteUrl}${url}`),
  ];
  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemaps/0.9">`,
    ...urls.map((url) => `  <url><loc>${url}</loc></url>`),
    `</urlset>`,
    ``,
  ].join("\n");
  rmSync(publicGenDir, { force: true, recursive: true });
  mkdirSync(publicGenDir, { recursive: true });
  writeFileSync(path.join(publicGenDir, "sitemap.xml"), xml);
  for (const doc of Object.values(docs)) {
    const filePath =
      doc.url === "/docs"
        ? path.join(publicGenDir, "docs.md")
        : path.join(publicGenDir, `${doc.url.slice(1)}.md`);
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, doc.raw);
  }
}

async function main() {
  rmSync(generatedDir, { force: true, recursive: true });
  mkdirSync(path.join(generatedDir, "elements"), { recursive: true });
  mkdirSync(dataDir, { recursive: true });

  // Original files, shown in the manual installation steps.
  cpSync(builtDir, path.join(generatedDir, "source"), { recursive: true });

  const files = readdirSync(builtDir);
  // tailwind.css is source for a project's own Tailwind build.
  const cssFiles = files
    .filter((file) => file.endsWith(".css") && file !== "tailwind.css")
    .sort((a, b) =>
      a === "theme.css" ? -1 : b === "theme.css" ? 1 : a.localeCompare(b),
    );
  const particlesCssInput = path.join(generatedDir, "particles.css");
  writeFileSync(
    particlesCssInput,
    [
      `/* Tailwind utilities used by the particle markup, layered after coss-wc. */`,
      `@reference "../../src/styles/reference.css";`,
      `@import "tailwindcss/utilities.css" layer(utilities) source(none);`,
      `@source "../../particles/*.{html,ts}";`,
      ``,
    ].join("\n"),
  );
  const particleCss = execFileSync(
    path.join(siteRoot, "node_modules/.bin/tailwindcss"),
    ["-i", particlesCssInput, "--optimize"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  // Tailwind preflight for the preview shadow roots, prepended to both
  // preview assets below. It is compiled from the installed tailwindcss
  // the same way as the particle utilities above; the library CSS itself
  // stays preflight-free. See styles/preview-preflight.css.
  const preflightCss = execFileSync(
    path.join(siteRoot, "node_modules/.bin/tailwindcss"),
    ["-i", path.join(siteRoot, "styles/preview-preflight.css"), "--optimize"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const baseCss = cssFiles
    .map((file) => readFileSync(path.join(builtDir, file), "utf8"))
    .join("\n");
  // @property rules only register outside cascade layers; the chrome bundle
  // imports this unlayered so the coss-wc CSS variables initialise.
  const propertyRules = [
    ...baseCss.matchAll(/@property\s+--[a-z0-9-]+\s*\{[^}]*\}/g),
  ].map((match) => match[0]);
  writeFileSync(
    path.join(generatedDir, "properties.css"),
    propertyRules.join("\n") + "\n",
  );
  const entries = files.filter((file) => file.endsWith(".ts")).sort();
  for (const file of entries) {
    const source = readFileSync(path.join(builtDir, file), "utf8").replace(
      /^import\s+["']\.\/[a-z-]+\.css["'];\n/gm,
      "",
    );
    // CSS-only built sources (and script-style ones like spinner) have
    // no import/export left after stripping; mark them as modules so
    // dynamic imports of the generated files typecheck.
    const moduleSource = /^\s*(import|export)\s/m.test(source)
      ? source
      : `${source}\nexport {};\n`;
    writeFileSync(path.join(generatedDir, "elements", file), moduleSource);
  }
  writeFileSync(
    path.join(generatedDir, "elements", "index.ts"),
    entries
      .filter((file) => file !== "define-slot.ts")
      .map((file) => `import "./${file.replace(/\.ts$/, "")}";`)
      .join("\n") + "\n",
  );

  // Per-particle element modules: see lib/preview-modules.ts.
  const derivation = derivePreviewModules({
    builtDir,
    particlesDir,
    cssParticlesDir,
    cemPath: path.join(
      repoRoot,
      "node_modules/@ui-sdk/web/custom-elements.json",
    ),
    entries,
  });
  const previewModules = derivation.modules;
  if (derivation.unknownTags.length) {
    process.stdout.write(
      `coss-wc site generate: particle tags with no defining module: ${derivation.unknownTags.join(", ")}\n`,
    );
  }
  // Prebind capture (jsdom) for the preview markup emitted below:
  // docs previews and the gallery carry bound markup so the
  // Declarative Shadow DOM previews are final at first paint. Code
  // blocks keep the raw authored markup (read from files directly).
  await startHighlighter();
  prebindImpl = createPrebinder({
    elementsDir: path.join(generatedDir, "elements"),
    previewModules: {
      ...previewModules,
      "particles-search": ["combobox", "scroll-area"],
    },
    scriptPathFor: (name, variant) =>
      variant === "css"
        ? path.join(cssParticlesDir, `${name}.ts`)
        : path.join(particlesDir, `${name}.ts`),
  });
  // UI SDK's kernel display defaults (the sheet it otherwise adopts
  // at upgrade) go into the preview stylesheet so the Declarative
  // Shadow DOM previews paint with final layout before upgrade.
  // The site's own elements get them the same way (client/chrome.ts).
  const displayCss = await prebindImpl.displayCss();
  writeFileSync(path.join(generatedDir, "ui-sdk-display.css"), displayCss);
  const previewBaseCss = [preflightCss, displayCss, baseCss].join("\n");
  const css = [previewBaseCss, particleCss].join("\n");
  // The coss-wc CSS ships as content-hashed asset files (immutable
  // caching, fetched once) instead of strings inlined into the
  // wc-preview bundle, whose base copy also duplicated the full CSS.
  const siteAssetsDir = path.join(generatedDir, "assets");
  mkdirSync(siteAssetsDir, { recursive: true });
  for (const stale of readdirSync(siteAssetsDir)) {
    if (stale.startsWith("coss-wc-")) {
      unlinkSync(path.join(siteAssetsDir, stale));
    }
  }
  const cssHash = createHash("sha256").update(css).digest("hex").slice(0, 8);
  const baseCssHash = createHash("sha256")
    .update(previewBaseCss)
    .digest("hex")
    .slice(0, 8);
  writeFileSync(path.join(siteAssetsDir, `coss-wc-${cssHash}.css`), css);
  writeFileSync(
    path.join(siteAssetsDir, `coss-wc-base-${baseCssHash}.css`),
    previewBaseCss,
  );
  writeFileSync(
    path.join(generatedDir, "coss-css-urls.ts"),
    [
      `export const cossWcCssUrl = "/assets/coss-wc-${cssHash}.css";`,
      `export const cossWcCssBaseUrl = "/assets/coss-wc-base-${baseCssHash}.css";`,
      "",
    ].join("\n"),
  );
  const particleFileNames = readdirSync(particlesDir);
  const scripts = particleFileNames
    .filter((file) => file.endsWith(".ts"))
    .map((file) => file.replace(/\.ts$/, ""))
    .sort();

  const cssScripts = existsSync(cssParticlesDir)
    ? readdirSync(cssParticlesDir)
        .filter((file) => file.endsWith(".ts"))
        .map((file) => file.replace(/\.ts$/, ""))
        .sort()
    : [];
  writeFileSync(
    path.join(generatedDir, "particle-scripts-css.ts"),
    [
      "type Mount = (root: HTMLElement) => void | (() => void);",
      "export type ParticleScript = { mount: Mount };",
      "type Load = () => Promise<ParticleScript>;",
      "",
      "export const particleScriptsCss: Record<string, Load> = {",
      ...cssScripts.map(
        (name) =>
          `  "${name}": () => import("../../registry/coss/particles-css/${name}"),`,
      ),
      "};",
      "",
    ].join("\n"),
  );

  writeFileSync(
    path.join(generatedDir, "site-config.js"),
    `export const siteUrl = ${JSON.stringify(siteUrl)};\n`,
  );

  const particleCount = particleFileNames.filter((file) =>
    file.endsWith(".html"),
  ).length;
  console.log(
    "coss-wc site:",
    [
      `${cssFiles.length} stylesheets`,
      `${entries.length} entries`,
      `${particleCount} particles`,
      `${scripts.length} particle scripts`,
      `${cssParticleNames.size} particle CSS versions`,
    ].join(", "),
  );

  await buildDocsData();
  await buildParticlesData();
  buildPreviewGroups(previewModules, scripts);
  buildSitemapAndRaw();
  // Release the Vite runner and jsdom window so their timers do not
  // hold this process open after the generation work is done.
  await prebindImpl.dispose();
}

await main();
