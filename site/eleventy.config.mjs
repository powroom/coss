import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { evaluate } from "@mdx-js/mdx";
import rehypePrettyCode from "rehype-pretty-code";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { cossWcCssBaseUrl, cossWcCssUrl } from "./generated/coss-css-urls.ts";
import { siteUrl } from "./generated/site-config.js";
import { siteCssUrl } from "./generated/site-css-url.js";
import { docsSidebar, pageLines, siteHeader } from "./lib/chrome.ts";
import {
  entryCss,
  entryFile,
  entryPreloads,
  pageCss,
  pageEntry,
} from "./lib/client-manifest.ts";
import { docsArticle, docsTocAside } from "./lib/docs-page.ts";
import { transformers } from "./lib/highlight-code.ts";
import { homePage, notFoundPage } from "./lib/home.ts";
import { Fragment, htmlOf, jsx, jsxs } from "./lib/html.ts";
import { createMDXComponents } from "./lib/mdx-components.ts";
import { matchingParticles, particleCards } from "./lib/particle-cards.ts";
import { particlesDescription, particlesPage } from "./lib/particles-page.ts";
import { particleCategories } from "./lib/particles-search.ts";
import { previewGroupFile } from "./lib/preview-group-file.ts";

const NAV_ITEMS = [
  { href: "/docs", label: "Docs" },
  { href: "/particles", label: "Particles" },
];

function readGeneratedJson(name) {
  const file = path.join(import.meta.dirname, "generated", name);
  return JSON.parse(readFileSync(file, "utf8"));
}

const docsData = readGeneratedJson("docs-data.json");
const { navGroups } = readGeneratedJson("nav-data.json");
const categories = readGeneratedJson("categories-data.json");
const particles = readGeneratedJson("particles-index.json");
const particlesSearch = readGeneratedJson("particles-search.json");

// The gallery has a page for each category (/particles?tags=button, see
// worker.ts) and one without a filter.
const particlePages = [
  { file: "/particles.html", tag: "" },
  ...particleCategories(particles).map((tag) => ({
    file: `/particles/${previewGroupFile(tag)}.html`,
    tag,
  })),
];

function particlesContent(tag) {
  const cards = tag
    ? particleCards(
        matchingParticles(particles, [tag]),
        readGeneratedJson(`data/particles/${previewGroupFile(tag)}.json`),
      )
    : "";
  return particlesPage({
    cards,
    particleCount: particles.length,
    search: particlesSearch[tag],
    siteUrl,
  });
}

// The address of a docs page, from its file: (root)/styling.mdx is
// /docs/styling, components/button.mdx is /docs/components/button.
function docsUrl(inputPath = "") {
  const match = /content\/docs\/(?:\(root\)\/)?(.+)\.mdx$/.exec(inputPath);
  if (!match) return "";
  return match[1] === "index" ? "/docs" : `/docs/${match[1]}`;
}

function docOf(data) {
  return docsData[docsUrl(data.page?.inputPath)];
}

function canonicalPath(data) {
  const inputPath = data.page?.inputPath ?? "";
  if (inputPath.endsWith("particles.njk")) return "/particles";
  if (inputPath.endsWith("index.njk")) return "/";
  return docsUrl(inputPath);
}

function pageTitle(data) {
  const doc = docOf(data);
  return doc ? `${doc.title} - coss-wc` : data.headTitle;
}

function pageDescription(data) {
  if (data.particlePage) return particlesDescription(particles.length);
  return docOf(data)?.description ?? data.metaDescription;
}

// The page of the client build that has this page's previews.
function previewGroup(data) {
  const doc = docOf(data);
  if (!doc) return data.particlePage?.tag ?? "";
  return Object.keys(doc.previews).length ? doc.url : "";
}

// Eleventy's documented MDX integration (addExtension + @mdx-js/mdx evaluate),
// with an HTML-string jsx runtime.
async function compileMdx(source, inputPath) {
  const { default: MDXContent } = await evaluate(source, {
    Fragment,
    baseUrl: pathToFileURL(path.resolve(inputPath)),
    development: false,
    jsx,
    jsxs,
    rehypePlugins: [
      rehypeSlug,
      [
        rehypePrettyCode,
        {
          theme: { dark: "github-dark", light: "github-light-default" },
          transformers,
        },
      ],
    ],
    remarkPlugins: [remarkGfm],
  });
  const components = createMDXComponents(docsData[docsUrl(inputPath)]);
  return async () => htmlOf(await MDXContent({ components }));
}

export default function (eleventyConfig) {
  eleventyConfig.addTemplateFormats("mdx");
  eleventyConfig.addExtension("mdx", { compile: compileMdx });

  eleventyConfig.addGlobalData("layout", "docs.njk");
  eleventyConfig.addGlobalData("particlePages", particlePages);
  eleventyConfig.addGlobalData("siteCssUrl", siteCssUrl);
  eleventyConfig.addGlobalData("siteUrl", siteUrl);
  eleventyConfig.addGlobalData("cossWcCss", {
    base: cossWcCssBaseUrl,
    full: cossWcCssUrl,
  });
  eleventyConfig.addGlobalData("eleventyComputed", {
    canonicalPath,
    canonicalUrl: (data) => {
      const url = canonicalPath(data);
      return url && siteUrl + (url === "/" ? "" : url);
    },
    docPage: docOf,
    entry: (data) => pageEntry(data.entryScript, previewGroup(data)),
    pageDescription,
    pageTitle,
    permalink: (data) => {
      const url = docsUrl(data.page?.inputPath);
      return url ? `${url}.html` : data.permalink;
    },
    previewGroup,
  });

  eleventyConfig.addFilter("entryFile", entryFile);
  eleventyConfig.addFilter("entryCss", entryCss);
  eleventyConfig.addFilter("entryPreloads", entryPreloads);
  eleventyConfig.addFilter("pageCss", pageCss);

  eleventyConfig.addShortcode("pageLines", pageLines);
  eleventyConfig.addShortcode("siteHeader", (currentPath) =>
    siteHeader({ currentPath, navGroups, navItems: NAV_ITEMS }),
  );
  eleventyConfig.addShortcode("docsSidebar", (currentPath) =>
    docsSidebar(navGroups, currentPath),
  );
  eleventyConfig.addShortcode("docsArticle", docsArticle);
  eleventyConfig.addShortcode("docsTocAside", docsTocAside);
  eleventyConfig.addShortcode("homeContent", () =>
    homePage({ categories, particleCount: particles.length }),
  );
  eleventyConfig.addShortcode("notFoundContent", notFoundPage);
  eleventyConfig.addShortcode("particlesContent", particlesContent);

  // scripts/build.mjs copies the client bundles, styles, fonts and generated
  // data into _site after this.
  return {
    dir: { includes: "_includes", input: "src", output: "_site" },
    markdownTemplateEngine: "njk",
    templateFormats: ["mdx", "njk", "html"],
  };
}
