import { cossWcCssBaseUrl } from "@generated/coss-css-urls";
import { particleScriptsCss } from "@generated/particle-scripts-css";
import type { Mount } from "@generated/preview-groups";
import type { CodeBlockData } from "../lib/doc-data.ts";
import { codeBlocks } from "../lib/components.ts";
import { getConfig, onConfigChange } from "./config";
import { registerDocumentProperties } from "./document-properties";

interface Preview {
  cleanup: ReturnType<Mount>;
  frame: HTMLElement | null;
  // The Declarative Shadow DOM children (stylesheet link + frame),
  // detached while the CSS variant is shown and restored verbatim
  // when switching back, so no second copy ships in the page.
  stash: DocumentFragment | null;
}

const previews = new Map<HTMLElement, Preview>();
const scripts = new Map<string, Mount>();
const cssScripts = new Map<string, Mount | undefined>();
const cssSheets = new Map<string, CSSStyleSheet>();
let cssBaseSheet: CSSStyleSheet | undefined;
let cssBaseLoad: Promise<void> | undefined;

function styleSheet(css: string): CSSStyleSheet {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  registerDocumentProperties(sheet);
  return sheet;
}

// The default (Tailwind) preview stylesheet reaches the shadow roots
// through the <link> inside each Declarative Shadow DOM template, so
// only the CSS variant's base sheet is fetched as text: once, from a
// content-hashed file.
async function loadCssBaseSheet(): Promise<void> {
  const response = await fetch(cossWcCssBaseUrl);
  if (!response.ok) {
    throw new Error(`Failed to load ${cossWcCssBaseUrl}: ${response.status}`);
  }
  cssBaseSheet = styleSheet(await response.text());
}

// What the CSS variant needs, loaded before a preview changes to it.
async function loadCssVariant(names: string[]): Promise<void> {
  cssBaseLoad ??= loadCssBaseSheet();
  await Promise.all([
    cssBaseLoad,
    ...names.map(async (name) => {
      if (cssScripts.has(name)) return;
      const module = await particleScriptsCss[name]?.();
      cssScripts.set(name, module?.mount);
    }),
  ]);
}

function particleSheet(name: string, css: string): CSSStyleSheet {
  let sheet = cssSheets.get(name);
  if (!sheet) {
    sheet = styleSheet(css);
    cssSheets.set(name, sheet);
  }
  return sheet;
}

function previewHosts(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("[data-wc-preview]")];
}

function previewName(host: HTMLElement): string {
  return host.dataset.wcPreview ?? "";
}

function templateHtml(host: HTMLElement, selector: string): string | null {
  const template = host.querySelector<HTMLTemplateElement>(selector);
  return template ? template.innerHTML : null;
}

// UI SDK renders its own content once the elements are defined, so the copies
// that stood in for it at first paint go.
function dropPreboundCopies(frame: HTMLElement): void {
  for (const copy of frame.querySelectorAll("[data-prebound]")) copy.remove();
}

function syncTheme(frame: HTMLElement): void {
  frame.classList.toggle(
    "dark",
    document.documentElement.classList.contains("dark"),
  );
}

// The scripts that wait for their elements to be bound.
const waiting = new Set<() => void>();

function runWaiting(): void {
  const runs = [...waiting];
  waiting.clear();
  for (const run of runs) {
    try {
      run();
    } catch (error) {
      reportError(error);
    }
  }
}

// A script changes what its elements hold, so it runs once UI SDK has bound and
// measured them, which takes several microtasks. An animation frame comes after
// all of those and still before the next paint. A page that was prerendered or
// opened in the background paints nothing, so there the next task does.
function runScript(
  host: HTMLElement,
  preview: Preview,
  mount: Mount | undefined,
): void {
  const { frame } = preview;
  if (!frame || !mount) return;
  if (!waiting.size) {
    if (document.visibilityState === "visible")
      requestAnimationFrame(runWaiting);
    else setTimeout(runWaiting);
  }
  waiting.add(() => {
    if (previews.get(host) !== preview || preview.frame !== frame) return;
    preview.cleanup = mount(frame);
  });
}

function stopScript(preview: Preview): void {
  if (typeof preview.cleanup === "function") preview.cleanup();
  preview.cleanup = undefined;
}

// Previews ship as Declarative Shadow DOM with prebound markup, so
// they are styled and final at first paint; this runs the script that
// brings one to life. The CSS variant is a stored preference the build
// cannot know, so switching to it (and back) swaps the shadow content.
// Both markups are prebound and everything a variant needs is loaded
// first, so the swap is a visual no-op apart from its own styles.
function showPreview(host: HTMLElement): void {
  // Without shadow/DSD support there is no imperative fallback: the
  // host stays empty.
  const shadow = host.shadowRoot;
  if (!shadow) return;
  const name = previewName(host);
  const preview = previews.get(host) ?? {
    cleanup: undefined,
    frame: null,
    stash: null,
  };
  previews.set(host, preview);
  stopScript(preview);

  const cssHtml = templateHtml(host, "[data-wc-css-html]");
  const cssText = templateHtml(host, "[data-wc-css]");
  if (
    getConfig().cssVariant === "css" &&
    cssBaseSheet &&
    cssScripts.has(name) &&
    cssHtml !== null &&
    cssText !== null
  ) {
    if (!preview.stash) {
      preview.stash = document.createDocumentFragment();
      preview.stash.append(...shadow.childNodes);
    }
    const frame = document.createElement("div");
    frame.style.display = "contents";
    frame.innerHTML = cssHtml;
    dropPreboundCopies(frame);
    syncTheme(frame);
    shadow.adoptedStyleSheets = [cssBaseSheet, particleSheet(name, cssText)];
    shadow.replaceChildren(frame);
    preview.frame = frame;
    runScript(host, preview, cssScripts.get(name));
    return;
  }

  if (preview.stash) {
    shadow.adoptedStyleSheets = [];
    shadow.replaceChildren(preview.stash);
    preview.stash = null;
  }
  preview.frame = shadow.querySelector<HTMLElement>("[data-wc-frame]");
  if (!preview.frame) return;
  dropPreboundCopies(preview.frame);
  syncTheme(preview.frame);
  runScript(host, preview, scripts.get(name));
}

// What the stored variant needs for these previews, before they are added.
export async function loadStoredVariant(names: string[]): Promise<void> {
  if (getConfig().cssVariant === "css") await loadCssVariant(names);
}

// An element renders as soon as it is defined, so call this in the step
// that defines the previews' elements, before the browser paints one
// without its script.
export function startPreviews(
  root: ParentNode,
  mounts: Record<string, Mount>,
): void {
  for (const [name, mount] of Object.entries(mounts)) scripts.set(name, mount);
  for (const host of previewHosts(root)) showPreview(host);
}

// The previews a page comes with (generated/pages). They start in the
// Tailwind variant they are in, and change once a stored CSS variant has loaded.
export function startPage(mounts: Record<string, Mount>): void {
  startPreviews(document, mounts);
  if (getConfig().cssVariant === "css") void changeVariant();
}

// Before the previews under `root` leave the page.
export function stopPreviews(root: ParentNode): void {
  for (const host of previewHosts(root)) {
    const preview = previews.get(host);
    if (preview) stopScript(preview);
    previews.delete(host);
  }
}

async function changeVariant(): Promise<void> {
  const hosts = previewHosts(document).filter((host) =>
    host.querySelector("[data-wc-css-html]"),
  );
  if (getConfig().cssVariant === "css") {
    await loadCssVariant(hosts.map(previewName));
  }
  for (const host of hosts) if (previews.has(host)) showPreview(host);
}

// CSS-variant code blocks ship as assets and load on first switch.
const cssCodeLoaded = new Set<string>();

async function ensureCssCodeBlocks(name: string): Promise<void> {
  if (cssCodeLoaded.has(name)) return;
  cssCodeLoaded.add(name);
  const containers = document.querySelectorAll<HTMLElement>(
    `[data-code-variant-for="${CSS.escape(name)}"]`,
  );
  if (!containers.length) return;
  try {
    const response = await fetch(`/data/particles-code/${name}-css.json`);
    if (!response.ok) return;
    const blocks = (await response.json()) as CodeBlockData[];
    const html = codeBlocks(blocks);
    containers.forEach((container) => {
      container.innerHTML = html;
    });
  } catch {
    // The Tailwind code stays available.
  }
}

function initCssCodeBlocks(): void {
  document
    .querySelectorAll<HTMLElement>("[data-code-variant-for]")
    .forEach((container) => {
      const name = container.dataset.codeVariantFor;
      if (name && getConfig().cssVariant === "css") {
        void ensureCssCodeBlocks(name);
      }
    });
}

initCssCodeBlocks();

let variant = getConfig().cssVariant;
onConfigChange((config) => {
  if (config.cssVariant === variant) return;
  variant = config.cssVariant;
  void changeVariant();
  if (variant === "css") {
    document
      .querySelectorAll<HTMLElement>("[data-code-variant-for]")
      .forEach((container) => {
        const name = container.dataset.codeVariantFor;
        if (name) void ensureCssCodeBlocks(name);
      });
  }
});

new MutationObserver(() => {
  for (const { frame } of previews.values()) if (frame) syncTheme(frame);
}).observe(document.documentElement, {
  attributeFilter: ["class"],
  attributes: true,
});
