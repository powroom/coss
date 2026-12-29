// Shared helpers for generate-data.mjs: highlighted code blocks,
// docs parsing (frontmatter helpers, table of contents, tag scans)
// and per-particle code and preview data.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import GithubSlugger from "github-slugger";
import { highlightCode } from "../lib/highlight-code.ts";

const highlightCache = new Map();
async function highlighted(code, language) {
  const key = `${language}\0${code}`;
  const cached = highlightCache.get(key);
  if (cached !== undefined) return cached;
  const html = await highlightCode(code, language, { showLineNumbers: true });
  highlightCache.set(key, html);
  return html;
}

export async function codeBlock(code, language, title) {
  return {
    title,
    language,
    code,
    highlightedHtml: await highlighted(code, language),
  };
}

export function readJson(file) {
  const value = JSON.parse(readFileSync(file, "utf8"));
  if (typeof value !== "object" || value === null || !("pages" in value)) {
    throw new Error(`Expected a meta.json with pages in ${file}`);
  }
  return {
    title: typeof value.title === "string" ? value.title : undefined,
    pages: value.pages,
  };
}

function cleanHeadingText(text) {
  return text
    .replace(/\{#([^}]*)\}\s*$/, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[`*_~]/g, "")
    .trim();
}

export function extractToc(body) {
  const slugger = new GithubSlugger();
  const toc = [];
  let inFence = false;
  for (const line of body.split("\n")) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (!match) continue;
    const depth = match[1].length;
    const rawText = match[2];
    const customId = rawText.match(/\{#([^}]+)\}\s*$/);
    const title = cleanHeadingText(rawText);
    if (!title) continue;
    const slug = customId ? customId[1] : slugger.slug(title);
    toc.push({ title, url: `#${slug}`, depth });
  }
  return toc;
}

function parseAttrs(attrStr) {
  const result = {};
  const attrRe = /(\w[\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+)))?/g;
  let match;
  while ((match = attrRe.exec(attrStr)) !== null) {
    result[match[1]] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return result;
}

export function findTags(body, tagName) {
  const re = new RegExp(
    `<${tagName}\\s+((?:[^>"']|"[^"]*"|'[^']*')*?)\\s*\\/>`,
    "g",
  );
  const tags = [];
  let match;
  while ((match = re.exec(body)) !== null) tags.push(parseAttrs(match[1]));
  return tags;
}

export function slugToName(slug) {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function docUrlFor(relativePath) {
  const withoutExt = relativePath.replace(/\.mdx$/, "");
  if (withoutExt === "(root)/index") return "/docs";
  if (withoutExt.startsWith("(root)/")) {
    return `/docs/${withoutExt.slice("(root)/".length)}`;
  }
  return `/docs/${withoutExt}`;
}

export function createParticleHelpers({
  particlesDir,
  cssParticlesDir,
  particles,
  prebindParticle,
}) {
  const cssParticleNames = new Set(
    existsSync(cssParticlesDir)
      ? readdirSync(cssParticlesDir)
          .filter((file) => file.endsWith(".css"))
          .map((file) => file.replace(/\.css$/, ""))
      : [],
  );

  async function particleCodeBlocks(name, variant = "tailwind") {
    const dir = variant === "css" ? cssParticlesDir : particlesDir;
    const htmlFile = path.join(dir, `${name}.html`);
    if (!existsSync(htmlFile)) return null;
    const blocks = [
      await codeBlock(readFileSync(htmlFile, "utf8"), "html", `${name}.html`),
    ];
    if (variant === "css") {
      blocks.push(
        await codeBlock(
          readFileSync(path.join(dir, `${name}.css`), "utf8"),
          "css",
          `${name}.css`,
        ),
      );
    }
    const scriptFile = path.join(dir, `${name}.ts`);
    if (existsSync(scriptFile)) {
      blocks.push(
        await codeBlock(readFileSync(scriptFile, "utf8"), "ts", `${name}.ts`),
      );
    }
    return blocks;
  }

  async function particleCssVariant(name) {
    if (!cssParticleNames.has(name)) return undefined;
    const html = readFileSync(
      path.join(cssParticlesDir, `${name}.html`),
      "utf8",
    );
    return {
      html: prebindParticle ? await prebindParticle(name, html, "css") : html,
      css: readFileSync(path.join(cssParticlesDir, `${name}.css`), "utf8"),
    };
  }

  const particleMetaByName = new Map(particles.map((p) => [p.name, p]));

  async function previewData(name) {
    const htmlFile = path.join(particlesDir, `${name}.html`);
    if (!existsSync(htmlFile)) return { missing: true };
    const codeBlocks = await particleCodeBlocks(name);
    const metaClassNameValue = particleMetaByName.get(name)?.meta?.className;
    const metaClassName =
      typeof metaClassNameValue === "string" ? metaClassNameValue : undefined;
    const cssVariant = await particleCssVariant(name);
    const cssBlocks = cssVariant ? await particleCodeBlocks(name, "css") : null;
    const html = readFileSync(htmlFile, "utf8");
    return {
      html: prebindParticle
        ? await prebindParticle(name, html, "tailwind")
        : html,
      className: metaClassName,
      codeBlocks: codeBlocks ?? [],
      ...(cssVariant && cssBlocks
        ? { css: { ...cssVariant, codeBlocks: cssBlocks } }
        : {}),
    };
  }
  return {
    cssParticleNames,
    particleCodeBlocks,
    particleCssVariant,
    previewData,
    prebindParticle: prebindParticle ?? null,
  };
}
