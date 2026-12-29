import { blueprint, artwork } from "./blueprint.ts";
import type { CategoryData } from "./doc-data.ts";
import { NEW_PAGES } from "./new-pages.ts";
import {
  pageHeaderDescription,
  pageHeaderHeading,
  pageHero,
  sectionCorners,
  siteFooterFull,
} from "./chrome.ts";
import { esc, escAttr } from "./html.ts";
import {
  badge,
  card,
  cardFrame,
  cardFrameHeader,
  cardPanel,
  cossButtonAttrs,
} from "./ui.ts";
import { cn } from "./utils.ts";

function categoryCard(category: CategoryData): string {
  const href = `/docs/components/${category.slug}`;
  const isNew = NEW_PAGES.includes(href);
  const thumbnail = artwork().thumbnails[category.slug] ?? "";
  const titleClasses = cn(
    "self-center font-semibold text-sm",
    "font-bold font-heading text-base",
    "[font-variation-settings:'GEOM'_50,'opsz'_32]",
  );
  const title = `<h2 class="${escAttr(titleClasses)}" data-slot="card-frame-title">
    <a class="before:absolute before:inset-0" href="${escAttr(href)}">
      ${esc(category.name)}
    </a>
  </h2>`;
  const description = `<p
    class="self-center text-muted-foreground text-sm line-clamp-2 sm:h-[2lh]"
    data-slot="card-frame-description"
  >
    ${category.description ? esc(category.description) : "\u00a0"}
  </p>`;
  const header = cardFrameHeader(
    `${title}${description}`,
    "static grid grid-rows-[auto_1fr]",
  );
  const newBadge = isNew ? badge("New", "info", "absolute end-3 top-3") : "";
  const panel = cardPanel(
    thumbnail,
    cn(
      "flex flex-1 items-center justify-center px-8",
      "[--border:--alpha(var(--color-black)/7%)]",
      "[--btn-from:--alpha(var(--color-primary)/90%)]",
      "[--btn-to:var(--color-primary)]",
      "in-[[data-slot=card-frame]:has(a:not(:hover))]:*:translate-y-0.5",
      "*:transition-transform *:duration-200",
      "dark:[--border:--alpha(var(--color-white)/3%)]",
      "dark:[--btn-from:var(--color-primary)]",
      "dark:[--btn-to:--alpha(var(--color-primary)/90%)]",
    ),
  );
  const preview = card(
    `${newBadge}${panel}`,
    cn(
      "pointer-events-none min-h-55 flex-1 flex-col flex-wrap",
      "overflow-x-auto",
      "bg-[color-mix(in_srgb,var(--color-card),var(--color-sidebar))]",
      "dark:bg-background",
    ),
  );
  return cardFrame(
    `${header}${preview}`,
    cn(
      "w-full after:pointer-events-none after:absolute after:-inset-[5px]",
      "after:-z-1 after:rounded-[calc(var(--radius-xl)+4px)] after:border",
      "after:border-border/64",
    ),
  );
}

export function homePage(options: {
  particleCount: number;
  categories: CategoryData[];
}): string {
  const art = artwork();
  const cards = options.categories
    .map((category) => categoryCard(category))
    .join("");
  const description = pageHeaderDescription(`The
    <a
      class="underline underline-offset-4 hover:text-foreground"
      href="https://coss.com/ui"
    >coss ui</a>
    components as accessible web components, powered by UI SDK. Use them in
    React, Vue, Svelte, Angular or plain HTML, and make the code your own.`);
  const hero = pageHero({
    heading: "coss ui, for every frontend.",
    content: `${description}
      <div class="mt-1 flex flex-wrap gap-2">
        <ui-button>
          <a ${cossButtonAttrs("default", "lg")} href="/docs">Get started</a>
        </ui-button>
        <ui-button>
          <a ${cossButtonAttrs("outline", "lg")} href="/particles">
            Browse ${options.particleCount} particles
          </a>
        </ui-button>
      </div>`,
    drawing: blueprint(art.primitivesBlueprint, "/data/blueprints/primitives"),
  });
  return `${hero}
  <div
    class="relative before:absolute before:inset-x-0 before:top-0 before:h-px
      before:bg-border/64"
  >
    ${sectionCorners()}
    <div class="container w-full">
      <div
        class="grid gap-6 pt-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8
          xl:grid-cols-4"
      >
        ${cards}
      </div>
    </div>
  </div>
  ${siteFooterFull()}`;
}

const ARROW_LEFT = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="-ms-1 opacity-60 transition-transform group-hover:-translate-x-0.5"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>`;

export function notFoundPage(): string {
  const drawing = blueprint(artwork().notFound, "/data/blueprints/not-found");
  const heading = pageHeaderHeading(
    "Page Not Found",
    "text-balance leading-[1.08] [font-variation-settings:'GEOM'_50]",
  );
  const description = pageHeaderDescription(
    "The page you\u2019re looking for doesn\u2019t exist or may have been moved.",
    "max-w-md text-pretty",
  );
  return `<section
    class="container flex w-full flex-1 flex-col items-center gap-5 py-10
      text-center [font-optical-sizing:auto] [font-synthesis:none] md:py-14
      lg:py-16"
  >
    <div class="pointer-events-none w-full max-w-140 select-none lg:-my-12">
      ${drawing}
    </div>
    ${heading}
    ${description}
    <div class="mt-1">
      <ui-button>
        <a ${cossButtonAttrs("default", "lg", "group")} href="/">
          ${ARROW_LEFT}
          Back to Home
        </a>
      </ui-button>
    </div>
  </section>
  ${siteFooterFull()}`;
}
