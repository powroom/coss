import { wcPreviewHost } from "./components.ts";
import type { ParticleEntry, ParticleMarkup } from "./doc-data.ts";
import { esc, escAttr } from "./html.ts";
import { icons, mcpIcon } from "./icons.ts";
import {
  card,
  cardFrame,
  cardFrameFooter,
  cardPanel,
  cossButtonAttrs,
} from "./ui.ts";
import { cn } from "./utils.ts";

function particleCard(
  particle: ParticleEntry,
  markup: ParticleMarkup | undefined,
): string {
  const copyRegistry = `<ui-tooltip>
    <ui-tooltip-trigger>
      <ui-button>
        <button
          ${cossButtonAttrs("outline", "icon-sm")}
          data-copy-registry
          data-name="${escAttr(particle.name)}"
          type="button"
        >
          <span class="sr-only">Copy</span>
          <span data-copy-icon>${mcpIcon()}</span>
          <span data-copied-icon hidden>${icons.tick("size-3.5")}</span>
        </button>
      </ui-button>
    </ui-tooltip-trigger>
    <ui-tooltip-content data-slot="tooltip-content" hidden data-copy-tooltip>
      Copy Registry URL
    </ui-tooltip-content>
  </ui-tooltip>`;
  const footer = `
    <p class="flex flex-1 gap-1 truncate text-muted-foreground text-xs">
      ${icons.informationCircle("size-3 h-lh shrink-0")}
      <span class="truncate">${esc(particle.description)}</span>
    </p>
    <div class="flex items-center gap-1.5">
      ${copyRegistry}
      <ui-button>
        <button
          ${cossButtonAttrs("outline", "sm", "text-sm")}
          data-particle-code
          data-name="${escAttr(particle.name)}"
          type="button"
        >
          View code
        </button>
      </ui-button>
    </div>
  `;
  const preview = markup?.html
    ? wcPreviewHost(particle.name, { ...markup, html: markup.html })
    : `<p class="text-muted-foreground text-sm">Component ${esc(particle.name)} not found</p>`;
  const cardInner = card(
    cardPanel(
      `<div data-particle data-slot="preview">${preview}</div>`,
      "flex flex-1 items-center justify-center lg:px-8 lg:py-12",
    ),
    "min-h-50 flex-1 flex-col flex-wrap overflow-x-auto dark:bg-background",
  );
  const frame = cardFrame(
    `${cardInner}${cardFrameFooter(footer, "flex items-center gap-3 p-2")}`,
    cn(
      "w-full after:pointer-events-none after:absolute after:-inset-[5px]",
      "after:-z-1 after:rounded-[calc(var(--radius-xl)+4px)] after:border",
      "after:border-border/64 dark:bg-background",
    ),
  );
  const classes = cn(
    "relative flex min-w-0",
    particle.meta?.colSpan === 2 && "lg:col-span-2",
    particle.meta?.className,
  );
  return `<div class="${escAttr(classes)}">${frame}</div>`;
}

function relevance(particle: ParticleEntry, tags: string[]): number {
  let weight = 0;
  for (const tag of tags) {
    const name = tag.replace(/\s+/g, "-");
    if (particle.name.startsWith(`p-${name}-`)) weight += 30;
    if (particle.registryDependencies?.includes(`@coss/${name}`)) weight += 20;
    if (particle.categories[0] === tag) weight += 10;
  }
  return weight;
}

// The particles that have every tag, the most relevant first.
export function matchingParticles(
  particles: ParticleEntry[],
  tags: string[],
): ParticleEntry[] {
  return particles
    .filter((particle) =>
      tags.every((tag) => particle.categories.includes(tag)),
    )
    .sort((a, b) => relevance(b, tags) - relevance(a, tags));
}

export function particleCards(
  particles: ParticleEntry[],
  markup: Record<string, ParticleMarkup>,
): string {
  const cards = particles
    .map((particle) => particleCard(particle, markup[particle.name]))
    .join("");
  return `<div class="grid flex-1 items-stretch gap-9 pb-12 lg:grid-cols-2 lg:gap-6 xl:gap-9">
    ${cards}
  </div>`;
}
