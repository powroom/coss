// Full static build: generate data, bundle client JS, compile site CSS,
// run Eleventy, then copy the shadcn registry and raw/sitemap files in.
// COSS_WC_URL is required, the same value the repository root build uses.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";

const siteRoot = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(siteRoot, "..");

if (!process.env.COSS_WC_URL) {
  throw new Error(
    "Set COSS_WC_URL to the site's URL (the same value the repository root build uses).",
  );
}

function step(name, fn) {
  const start = performance.now();
  process.stdout.write(`coss-wc site build: ${name}\u2026\n`);
  fn();
  const seconds = ((performance.now() - start) / 1000).toFixed(1);
  process.stdout.write(`coss-wc site build: ${name} done in ${seconds}s\n`);
}

const bin = (name) => path.join(siteRoot, "node_modules/.bin", name);
const generated = path.join(siteRoot, "generated");
const out = path.join(siteRoot, "_site");

step("generate data", () => {
  const script = path.join(siteRoot, "scripts/generate-data.mjs");
  execFileSync(process.execPath, [script], { stdio: "inherit" });
});

step("bundle client", () => {
  const config = path.join(siteRoot, "vite.client.config.ts");
  execFileSync(bin("vp"), ["build", "--config", config], { stdio: "inherit" });
});

step("compile styles", () => {
  const compiled = path.join(generated, "styles.css");
  execFileSync(
    bin("tailwindcss"),
    [
      "-i",
      path.join(siteRoot, "styles/globals.css"),
      "-o",
      compiled,
      "--optimize",
    ],
    { stdio: "inherit" },
  );
  const assets = path.join(generated, "assets");
  mkdirSync(assets, { recursive: true });
  const hash = createHash("sha256")
    .update(readFileSync(compiled))
    .digest("hex")
    .slice(0, 8);
  cpSync(compiled, path.join(assets, `styles-${hash}.css`));
  writeFileSync(
    path.join(generated, "site-css-url.js"),
    `export const siteCssUrl = "/assets/styles-${hash}.css";\n`,
  );
});

step("eleventy", () => {
  // Start empty, or pages and files of earlier builds stay in the output.
  rmSync(out, { recursive: true, force: true });
  execFileSync(bin("eleventy"), [], { stdio: "inherit" });
});

step("copy assets, registry and raw files", () => {
  // /assets is cached forever (_headers), so every file in it has a
  // content hash in its name. /data holds what the pages fetch by a fixed
  // name; browsers revalidate it.
  cpSync(path.join(generated, "client-dist/assets"), path.join(out, "assets"), {
    recursive: true,
  });
  cpSync(path.join(generated, "assets"), path.join(out, "assets"), {
    recursive: true,
  });
  cpSync(path.join(siteRoot, "assets/fonts"), path.join(out, "fonts"), {
    recursive: true,
  });
  cpSync(path.join(siteRoot, "assets/icons"), out, { recursive: true });
  cpSync(
    path.join(siteRoot, "assets/social/social-image.png"),
    path.join(out, "social-image.png"),
  );
  cpSync(path.join(siteRoot, "_headers"), path.join(out, "_headers"));
  cpSync(path.join(generated, "data"), path.join(out, "data"), {
    recursive: true,
  });
  for (const name of ["primitives", "particles", "not-found"]) {
    cpSync(
      path.join(siteRoot, `assets/art/animated/${name}.html`),
      path.join(out, `data/blueprints/${name}.html`),
    );
  }
  cpSync(path.join(repoRoot, "public/r"), path.join(out, "r"), {
    recursive: true,
  });
  cpSync(path.join(generated, "public"), out, { recursive: true });
});
