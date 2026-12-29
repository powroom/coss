import "./chrome";
import { isValidRegistryCategory } from "../../meta/registry-categories.ts";
import type {
  CodeBlockData,
  ParticleEntry,
  ParticleMarkup,
} from "../lib/doc-data.ts";
import {
  codeBlockCommand,
  codeBlocks,
  cssVariantSwitch,
  type PackageManager,
} from "../lib/components";
import { matchingParticles, particleCards } from "../lib/particle-cards";
import { particleCategories, searchGroups } from "../lib/particles-search";
import { previewGroupFile } from "../lib/preview-group-file";
import { cn } from "../lib/utils";
import particles from "@generated/particles-index.json";
import { previewGroups } from "@generated/preview-groups";
import { initBlueprints } from "./blueprint";
import "./blueprint.css";
import "@generated/elements/combobox";
import { getConfig, onConfigChange } from "./config";
import { syncConfigTabs } from "./config-tabs";
import { loadStoredVariant, startPreviews, stopPreviews } from "./wc-preview";

type ComboboxElement = HTMLElement & { open: boolean; value: string[] };
type DrawerElement = HTMLElement & { open: boolean };

const siteUrl = (
  JSON.parse(
    document.querySelector("#site-config")?.textContent ?? '{"url":""}',
  ) as { url: string }
).url;

let rawTags: string[] = tagsFromUrl();
const codeCache = new Map<string, Promise<CodeBlockData[]>>();
const markupCache = new Map<string, Promise<Record<string, ParticleMarkup>>>();
let currentDrawerParticle: ParticleEntry | null = null;
let displayRun = 0;

function tagsFromUrl(): string[] {
  return (
    new URLSearchParams(window.location.search)
      .get("tags")
      ?.split(",")
      .filter(Boolean) ?? []
  );
}

async function loadCode(
  name: string,
  variant: "tailwind" | "css",
): Promise<CodeBlockData[]> {
  const key = variant === "css" ? `${name}-css` : name;
  let cached = codeCache.get(key);
  if (!cached) {
    cached = fetch(`/data/particles-code/${key}.json`)
      .then(async (response) =>
        response.ok ? ((await response.json()) as CodeBlockData[]) : [],
      )
      .catch(() => []);
    codeCache.set(key, cached);
  }
  return cached;
}

// The preview markup of a category's particles.
function loadMarkup(category: string): Promise<Record<string, ParticleMarkup>> {
  let cached = markupCache.get(category);
  if (!cached) {
    cached = fetch(`/data/particles/${previewGroupFile(category)}.json`).then(
      async (response) => {
        if (!response.ok) throw new Error(`particles: HTTP ${response.status}`);
        return (await response.json()) as Record<string, ParticleMarkup>;
      },
    );
    cached.catch(() => markupCache.delete(category));
    markupCache.set(category, cached);
  }
  return cached;
}

// --- Search field ----------------------------------------------------------
function searchCombobox(): ComboboxElement | null {
  return document.querySelector<ComboboxElement>("[data-particles-combobox]");
}

function selectedTags(): string[] {
  const categories = particleCategories(particles);
  return rawTags.filter((tag) => categories.includes(tag));
}

function updateTags(tags: string[]): void {
  const url = tags.length
    ? `/particles?tags=${encodeURIComponent(tags.join(","))}`
    : "/particles";
  window.history.pushState(null, "", url);
  rawTags = tags;
}

function renderSearchField(combobox: ComboboxElement): void {
  const selected = selectedTags();
  combobox.value = selected;
  const list = combobox.querySelector<HTMLElement>("ui-combobox-list");
  if (list) list.innerHTML = searchGroups(particles, selected);
}

function initSearchField(): void {
  const combobox = searchCombobox();
  if (!combobox) return;
  // The page comes with the field of its category, bound at build time
  // (lib/particles-search.ts). UI SDK renders the chips itself from here on.
  for (const copy of combobox.querySelectorAll("[data-prebound]"))
    copy.remove();
  const selected = selectedTags();
  if (combobox.getAttribute("default-value") !== selected.join(", ")) {
    renderSearchField(combobox);
  }

  combobox.addEventListener("valuechange", (event) => {
    const { value } = (event as CustomEvent<{ value: string[] }>).detail;
    updateTags(value);
    combobox.open = false;
    renderSearchField(combobox);
    void renderDisplay();
    if (value.length === 0) combobox.open = true;
  });

  if (selected.length === 0) combobox.open = true;
}

// --- Cards -------------------------------------------------------------------
function installNameFor(particle: ParticleEntry): string {
  return getConfig().cssVariant === "css" && particle.css
    ? `${particle.name}-css`
    : particle.name;
}

async function renderDisplay(): Promise<void> {
  const container = document.querySelector<HTMLElement>(
    "[data-particles-display]",
  );
  if (!container) return;
  const run = ++displayRun;
  const show = (html: string): void => {
    stopPreviews(container);
    // The setter that parses declarative shadow roots; innerHTML leaves them
    // as inert templates.
    container.setHTMLUnsafe(html);
    // Kept the footer out of view until now (particles-page.ts).
    container.classList.remove("min-h-svh");
  };
  if (rawTags.length === 0) {
    show("");
    return;
  }
  const matching = rawTags.every(isValidRegistryCategory)
    ? matchingParticles(particles, rawTags)
    : [];
  if (matching.length === 0) {
    show(`<div class="text-center">
      <p class="text-muted-foreground">
        No particles found for the selected filters
      </p>
    </div>`);
    return;
  }
  // Every card has the first tag, so that category's files cover them all.
  const [markup, { scripts }] = await Promise.all([
    loadMarkup(rawTags[0]),
    previewGroups[rawTags[0]](),
    loadStoredVariant(matching.map((particle) => particle.name)),
  ]);
  // The filters may have changed while the files loaded.
  if (run !== displayRun) return;
  show(particleCards(matching, markup));
  startPreviews(container, scripts);
}

// --- Drawer ------------------------------------------------------------------
function installCommands(
  particle: ParticleEntry,
): Record<PackageManager, string> {
  const item = `@coss-wc/${installNameFor(particle)}`;
  return {
    bun: `bunx --bun shadcn@latest add ${item}`,
    npm: `npx shadcn@latest add ${item}`,
    pnpm: `pnpm dlx shadcn@latest add ${item}`,
    yarn: `yarn dlx shadcn@latest add ${item}`,
  };
}

// One file scrolls inside its frame; several scroll together.
function codePanel(
  variant: string,
  blocks: CodeBlockData[],
  hidden: boolean,
): string {
  const className = cn(
    "flex min-h-0 flex-1 flex-col *:first:mt-0",
    blocks.length > 1 && "overflow-y-auto *:shrink-0",
  );
  return `<div
    class="${className}"
    data-code-variant="${variant}"
    ${hidden ? "hidden" : ""}
  >
    ${codeBlocks(blocks)}
  </div>`;
}

async function fillDrawer(particle: ParticleEntry): Promise<void> {
  const body = document.querySelector<HTMLElement>(
    "[data-particle-drawer-body]",
  );
  if (!body) return;
  currentDrawerParticle = particle;
  const [tailwindBlocks, cssBlocks] = await Promise.all([
    loadCode(particle.name, "tailwind"),
    particle.css
      ? loadCode(particle.name, "css")
      : Promise.resolve([] as CodeBlockData[]),
  ]);
  if (currentDrawerParticle !== particle) return;
  const variant = getConfig().cssVariant;
  body.innerHTML = `<div>
      <div class="mb-4 flex h-7 items-center justify-between">
        <h2 class="font-heading font-semibold text-xl">Installation</h2>
        ${cssVariantSwitch()}
      </div>
      <figure data-rehype-pretty-code-figure>${codeBlockCommand(installCommands(particle))}</figure>
    </div>
    <div class="flex h-full flex-1 flex-col overflow-hidden">
      <h2 class="mt-6 mb-4 font-heading font-semibold text-xl">Code</h2>
      ${codePanel("tailwind", tailwindBlocks, variant === "css" && particle.css)}
      ${particle.css ? codePanel("css", cssBlocks, variant !== "css") : ""}
    </div>`;
  syncConfigTabs(body);
}

function openDrawer(particle: ParticleEntry): void {
  const drawer = document.querySelector<DrawerElement>(
    "[data-particle-drawer]",
  );
  if (!drawer) return;
  void fillDrawer(particle);
  drawer.open = true;
}

function initDrawer(): void {
  document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const codeButton = target.closest<HTMLElement>("[data-particle-code]");
    if (codeButton) {
      const particle = particles.find(
        (entry) => entry.name === codeButton.dataset.name,
      );
      if (particle) openDrawer(particle);
      return;
    }
    const registryButton = target.closest<HTMLElement>("[data-copy-registry]");
    if (registryButton) {
      const particle = particles.find(
        (entry) => entry.name === registryButton.dataset.name,
      );
      if (!particle) return;
      const value = `${siteUrl}/r/${installNameFor(particle)}.json`;
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(value).then(() => {
          const copyIcon =
            registryButton.querySelector<HTMLElement>("[data-copy-icon]");
          const copiedIcon =
            registryButton.querySelector<HTMLElement>("[data-copied-icon]");
          if (copyIcon) copyIcon.hidden = true;
          if (copiedIcon) copiedIcon.hidden = false;
          const tooltip = registryButton
            .closest("ui-tooltip")
            ?.querySelector<HTMLElement>("[data-copy-tooltip]");
          const previous = tooltip?.textContent;
          if (tooltip) tooltip.textContent = "Copied";
          window.setTimeout(() => {
            if (copyIcon) copyIcon.hidden = false;
            if (copiedIcon) copiedIcon.hidden = true;
            if (tooltip && previous) tooltip.textContent = previous;
          }, 2000);
        });
      }
    }
  });
  // Another variant installs another item; the drawer keeps its focus and scroll position.
  onConfigChange(() => {
    if (!currentDrawerParticle) return;
    for (const [manager, command] of Object.entries(
      installCommands(currentDrawerParticle),
    )) {
      const code = document.querySelector(
        `[data-particle-drawer-body] [data-pm-command="${manager}"]`,
      );
      if (code) code.textContent = command;
    }
  });
}

// --- Init --------------------------------------------------------------------
function init(): void {
  initBlueprints();
  initSearchField();
  // A category's page comes with its cards, and its own module starts them.
  const cards = document.querySelector("[data-particles-display]");
  if (!cards?.childElementCount) void renderDisplay();
  initDrawer();
  window.addEventListener("popstate", () => {
    const tags = tagsFromUrl();
    // A link to a hash on this page fires popstate too; the filters are the same.
    if (tags.join() === rawTags.join()) return;
    rawTags = tags;
    const combobox = searchCombobox();
    if (combobox) renderSearchField(combobox);
    void renderDisplay();
  });
}

init();
