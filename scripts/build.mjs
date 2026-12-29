import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { values: args } = parseArgs({
  options: {
    out: { type: "string", default: root },
    only: { type: "string" },
    "no-registry": { type: "boolean", default: false },
  },
});
const outRoot = resolve(args.out);
const out = join(outRoot, "registry", "coss");
const namespace = "@coss-wc";
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const uiSdkVersion = pkg.devDependencies["@ui-sdk/web"].replace(/^\^/, "");

const banner =
  "/*! coss-wc | MIT License | coss ui (c) 2025 coss.com and Origin UI | Tailwind CSS (c) Tailwind Labs, Inc. | Lucide (c) Lucide Icons and Contributors, ISC */\n";

const tailwind = join(root, "node_modules", ".bin", "tailwindcss");

function compileCss(input, output) {
  execFileSync(tailwind, ["--input", input, "--output", output, "--optimize"], {
    cwd: root,
    stdio: ["ignore", "ignore", "inherit"],
  });
  const css = readFileSync(output, "utf8").replace(
    /^\/\*! tailwindcss [^*]*\*\/\n/,
    banner,
  );
  writeFileSync(output, css);
}

function title(name) {
  return name
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

rmSync(join(outRoot, "registry"), { recursive: true, force: true });
mkdirSync(out, { recursive: true });

compileCss(join(root, "src/styles/theme.css"), join(out, "theme.css"));
copyFileSync(join(root, "src/lib/define-slot.ts"), join(out, "define-slot.ts"));
writeFileSync(
  join(out, "tailwind.css"),
  readFileSync(join(root, "src/styles/tailwind.css"), "utf8").replace(
    '@import "./tokens.css";',
    () => readFileSync(join(root, "src/styles/tokens.css"), "utf8").trim(),
  ),
);

const items = [
  {
    name: "theme",
    type: "registry:item",
    title: "Theme",
    description:
      "coss tokens, light and dark, the cascade layer order and the base reset every component needs.",
    files: [
      {
        path: "registry/coss/theme.css",
        type: "registry:file",
        target: "@ui/theme.css",
      },
    ],
  },
  {
    name: "tailwind",
    type: "registry:item",
    title: "Tailwind",
    description:
      "coss tokens as Tailwind theme values and the coss base rules, for projects with Tailwind CSS.",
    files: [
      {
        path: "registry/coss/tailwind.css",
        type: "registry:file",
        target: "@ui/tailwind.css",
      },
    ],
  },
  {
    name: "define-slot",
    type: "registry:lib",
    title: "Define Slot",
    description:
      "Registers the light DOM coss-* elements that carry a data-slot.",
    files: [
      {
        path: "registry/coss/define-slot.ts",
        type: "registry:lib",
        target: "@ui/define-slot.ts",
      },
    ],
  },
];

const components = readdirSync(join(root, "src/components"), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) => !args.only || args.only.split(",").includes(name))
  .sort();

for (const name of components) {
  const dir = join(root, "src/components", name);
  compileCss(join(dir, `${name}.css`), join(out, `${name}.css`));
  copyFileSync(join(dir, `${name}.ts`), join(out, `${name}.ts`));

  const source = readFileSync(join(dir, `${name}.ts`), "utf8");
  const imports = [
    ...source.matchAll(/import\s+(?:[^"']+\s+from\s+)?["']([^"']+)["']/g),
  ].map((match) => match[1]);
  const dependencies = imports.some((spec) => spec.startsWith("@ui-sdk/"))
    ? [`@ui-sdk/web@${uiSdkVersion}`, `@ui-sdk/core@${uiSdkVersion}`]
    : [];
  const registryDependencies = [`${namespace}/theme`];
  for (const spec of imports) {
    const local = spec.match(/^\.\/([a-z-]+?)(?:\.css)?$/)?.[1];
    if (!local || local === name || local === "theme") continue;
    const dependency = `${namespace}/${local}`;
    if (!registryDependencies.includes(dependency))
      registryDependencies.push(dependency);
  }

  items.push({
    name,
    type: "registry:ui",
    title: title(name),
    description: `coss ${title(name)} as light DOM web components.`,
    dependencies,
    registryDependencies,
    files: [
      {
        path: `registry/coss/${name}.ts`,
        type: "registry:ui",
        target: `@ui/${name}.ts`,
      },
      {
        path: `registry/coss/${name}.css`,
        type: "registry:file",
        target: `@ui/${name}.css`,
      },
    ],
  });
}

// The plain CSS version of each particle, generated into registry/coss/.
// It runs before the --no-registry exit so a typecheck build leaves a
// complete registry/coss/ for the site build to read.
const { particles } = await import(join(root, "meta/registry-particles.ts"));
const { generateParticleCssVersions } = await import("./particles-css.mjs");
const cssVersions = await generateParticleCssVersions({
  root,
  outDir: out,
  particles,
});

if (args["no-registry"]) process.exit(0);

// Where the docs site is served, basePath included; shadcn needs it as the homepage.
const homepage = process.env.COSS_WC_URL;
if (!homepage)
  throw new Error(
    "Set COSS_WC_URL to the docs site's URL to build the registry.",
  );

// Particles: the docs' examples, installable like coss's. Their descriptions
// and the components they use come from the coss metadata kept beside them.
const particlesDir = join(root, "particles");
const componentNames = new Set(components);
const particleFiles = readdirSync(particlesDir);
for (const particle of particles) {
  if (!particleFiles.includes(`${particle.name}.html`)) continue;
  const files = [
    {
      path: `particles/${particle.name}.html`,
      type: "registry:file",
      target: `@components/${particle.name}.html`,
    },
  ];
  const dependencies = [];
  if (particleFiles.includes(`${particle.name}.ts`)) {
    // Not registry:file: the CLI would leave the types in for "tsx": false.
    files.push({
      path: `particles/${particle.name}.ts`,
      type: "registry:component",
      target: `@components/${particle.name}.ts`,
    });
    const script = readFileSync(
      join(particlesDir, `${particle.name}.ts`),
      "utf8",
    );
    for (const [, spec] of script.matchAll(
      /import\s+(?:[^"']+\s+from\s+)?["']([^"'./][^"']*)["']/g,
    )) {
      const pkgName = spec.startsWith("@")
        ? spec.split("/").slice(0, 2).join("/")
        : spec.split("/")[0];
      if (!dependencies.includes(pkgName)) dependencies.push(pkgName);
    }
  }
  const registryDependencies = (particle.registryDependencies ?? [])
    .map((dependency) => dependency.replace(/^@coss\//, ""))
    .filter((dependency) => componentNames.has(dependency))
    .map((dependency) => `${namespace}/${dependency}`);
  items.push({
    name: particle.name,
    type: "registry:block",
    description: particle.description,
    categories: particle.categories,
    dependencies,
    // Only coss-wc components; coss's React hooks have no counterpart here.
    registryDependencies,
    files,
  });
  if (cssVersions.has(particle.name)) {
    const cssFiles = [
      {
        path: `registry/coss/particles-css/${particle.name}.html`,
        type: "registry:file",
        target: `@components/${particle.name}.html`,
      },
      {
        path: `registry/coss/particles-css/${particle.name}.css`,
        type: "registry:file",
        target: `@components/${particle.name}.css`,
      },
    ];
    if (cssVersions.get(particle.name).hasScript) {
      cssFiles.push({
        path: `registry/coss/particles-css/${particle.name}.ts`,
        type: "registry:component",
        target: `@components/${particle.name}.ts`,
      });
    }
    items.push({
      name: `${particle.name}-css`,
      type: "registry:block",
      description: particle.description,
      categories: particle.categories,
      dependencies,
      registryDependencies,
      files: cssFiles,
    });
  }
}

writeFileSync(
  join(root, "registry.json"),
  `${JSON.stringify(
    {
      $schema: "https://ui.shadcn.com/schema/registry.json",
      name: "coss-wc",
      homepage,
      items,
    },
    null,
    2,
  )}\n`,
);

rmSync(join(root, "public", "r"), { recursive: true, force: true });
execFileSync(
  join(root, "node_modules", ".bin", "shadcn"),
  ["build", "registry.json", "--output", "public/r"],
  {
    cwd: root,
    stdio: "inherit",
  },
);
