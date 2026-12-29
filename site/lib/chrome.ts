import type { NavGroupData, NavItemData, TocItem } from "./doc-data.ts";
import { NEW_PAGES } from "./new-pages.ts";
import { esc, escAttr, type HtmlChild, rawHtml } from "./html.ts";
import { icons } from "./icons.ts";
import { badge, cossButtonAttrs, kbd, scrollArea, separator } from "./ui.ts";
import { cn } from "./utils.ts";

type NavLink = { href: string; label: string };

export function pageHeaderHeading(
  children: HtmlChild,
  className?: string,
): string {
  const classes = cn("font-bold font-heading text-4xl lg:text-5xl", className);
  return `<h1 class="${escAttr(classes)}">${rawHtml(children)}</h1>`;
}

// The top of the home and particles pages: a heading, what it introduces and
// the page's blueprint drawing beside them.
export function pageHero(options: {
  heading: string;
  content: string;
  drawing: string;
}): string {
  const heading = pageHeaderHeading(
    options.heading,
    cn(
      "text-balance text-[clamp(2.25rem,1.5rem+2.6vw,4rem)] leading-none",
      "[font-variation-settings:'GEOM'_50]",
      "lg:text-[clamp(2.25rem,1.5rem+2.6vw,4rem)]",
    ),
  );
  return `<section
    class="container grid w-full items-center gap-6 py-10 md:py-14
      lg:grid-cols-2 lg:gap-10 lg:py-28 xl:gap-16"
  >
    <div
      class="flex w-full min-w-0 max-w-xl flex-col items-start gap-5
        [font-optical-sizing:auto] [font-synthesis:none]"
    >
      ${heading}
      ${options.content}
    </div>
    <div class="pointer-events-none mx-auto hidden w-full max-w-140 select-none lg:-my-24 lg:block">
      ${options.drawing}
    </div>
  </section>`;
}

export function pageHeaderDescription(
  children: HtmlChild,
  className?: string,
): string {
  return `<p class="${escAttr(cn("text-muted-foreground lg:text-lg", className))}">${rawHtml(children)}</p>`;
}

function mainNav(items: NavLink[], currentPath: string): string {
  const links = items
    .map((item) => {
      const active =
        currentPath === item.href || currentPath.startsWith(`${item.href}/`);
      const state = active ? ' aria-current="page" data-pressed="true"' : "";
      return `<ui-button>
        <a
          ${cossButtonAttrs("ghost", "default", active ? "text-primary" : "")}${state}
          href="${escAttr(item.href)}"
        >
          ${esc(item.label)}
        </a>
      </ui-button>`;
    })
    .join("");
  return `<nav class="items-center gap-2 hidden lg:flex">${links}</nav>`;
}

function modeSwitcher(): string {
  return `<ui-button>
    <button
      ${cossButtonAttrs("ghost", "icon", "relative size-8")}
      data-theme-toggle
      title="Toggle theme"
    >
      ${icons.layerMask("size-4 -rotate-45")}
      <span class="sr-only">Toggle theme</span>
    </button>
  </ui-button>`;
}

// Only the button hides on a small screen: Ctrl+K opens the dialog there too.
function searchDialog(): string {
  // Items are rendered by the client from /data/search.json on first open.
  const results = scrollArea(
    "<ui-command-list data-search-list></ui-command-list>",
    undefined,
    " data-overscroll-contain data-scrollbar-gutter data-scroll-fade",
  );
  return `<ui-dialog data-command-dialog data-site-search>
    <div class="mx-2 hidden w-full flex-1 md:flex md:w-auto md:flex-none">
      <ui-dialog-trigger>
        <ui-button>
          <button
            ${cossButtonAttrs("outline", "default", "w-full")}
            data-search-trigger
          >
            ${icons.search()}
            <span class="sr-only">Search documentation</span>
            ${kbd(kbd("<span data-kbd-mod>Ctrl</span>") + kbd("K", "aspect-square"), "gap-1", true)}
          </button>
        </ui-button>
      </ui-dialog-trigger>
    </div>
    <ui-dialog-backdrop hidden></ui-dialog-backdrop>
    <ui-dialog-viewport hidden>
      <ui-dialog-content aria-label="Search documentation" hidden>
        <ui-command data-site-command>
          <ui-command-input>
            <coss-command-start-addon aria-hidden="true">
              ${icons.search("h-4 w-4")}
            </coss-command-start-addon>
            <input
              aria-label="Search documentation"
              placeholder="Search documentation\u2026"
              data-search-input
            >
          </ui-command-input>
          <coss-command-panel>
            <ui-command-empty>No results found.</ui-command-empty>
            ${results}
          </coss-command-panel>
          <coss-command-footer>
            <div class="flex items-center gap-2">
              <span class="whitespace-nowrap">Go to Page</span>
              ${kbd(icons.arrowTurnBackward())}
            </div>
            <div class="hidden min-w-0 items-center gap-2" data-search-payload>
              <span class="truncate font-mono" data-search-payload-text></span>
              ${kbd(kbd("<span data-kbd-mod>Ctrl</span>") + kbd("C"), undefined, true)}
            </div>
          </coss-command-footer>
        </ui-command>
      </ui-dialog-content>
    </ui-dialog-viewport>
  </ui-dialog>`;
}

function mobileLink(
  href: string,
  children: HtmlChild,
  external = false,
): string {
  const target = external ? ' rel="noreferrer" target="_blank"' : "";
  return `<a class="flex items-center gap-2 py-1.5 text-muted-foreground" href="${escAttr(href)}"${target}>${rawHtml(children)}</a>`;
}

function mobileNav(items: NavLink[], navGroups: NavGroupData[]): string {
  const groups = navGroups
    .map((group, index) => {
      const links = group.items
        .map((item: NavItemData) =>
          mobileLink(
            item.url,
            `${esc(item.name)}${NEW_PAGES.includes(item.url) ? badge("New", "info") : ""}`,
            item.external,
          ),
        )
        .join("");
      return `<div class="flex flex-col gap-3">
        <div class="font-medium text-sm">${esc(group.name)}</div>
        <div class="flex flex-col gap-0.5">${links}</div>
      </div>`;
    })
    .join("");
  const panel = `<coss-drawer-panel class="flex flex-col gap-12 p-6 pt-8">
    <div class="flex flex-col gap-3">
      <div class="font-medium text-sm">Menu</div>
      <div class="flex flex-col gap-1">
        ${mobileLink("/", "Home")}
        ${items.map((item) => mobileLink(item.href, esc(item.label))).join("")}
      </div>
    </div>
    <div class="flex flex-col gap-8">${groups}</div>
  </coss-drawer-panel>`;
  return `<ui-drawer side="left" class="flex lg:hidden">
    <ui-drawer-trigger>
      <ui-button>
        <button
          ${cossButtonAttrs("ghost", "icon", "relative -ms-1.5 size-8 flex lg:hidden")}
          type="button"
        >
          ${icons.menu("size-5")}
          <span class="sr-only">Toggle Menu</span>
        </button>
      </ui-button>
    </ui-drawer-trigger>
    <ui-drawer-backdrop hidden></ui-drawer-backdrop>
    <ui-drawer-content data-variant="straight" hidden>
      <ui-drawer-close>
        <ui-button>
          <button
            ${cossButtonAttrs("ghost", "icon", "absolute end-2 top-2 z-1")}
            type="button"
            aria-label="Close"
          >
            ${icons.x()}
          </button>
        </ui-button>
      </ui-drawer-close>
      ${scrollArea(panel, "touch-auto", " data-overscroll-contain")}
    </ui-drawer-content>
  </ui-drawer>`;
}

export function siteHeader(options: {
  currentPath: string;
  navItems: NavLink[];
  navGroups: NavGroupData[];
}): string {
  return `<header
    class="sticky top-0 z-40 w-full bg-sidebar/80 backdrop-blur-sm
      before:absolute before:inset-x-0 before:bottom-0 before:h-px
      before:bg-border/64"
  >
    <div
      class="container relative flex h-(--header-height) w-full items-center
        justify-between gap-2 px-4 sm:px-6"
    >
      ${mobileNav(options.navItems, options.navGroups)}
      <a
        class="flex shrink-0 items-center gap-1.5 font-bold font-heading
          text-[1.375em] [font-variation-settings:'GEOM'_50,'opsz'_32]
          sm:text-2xl"
        href="/"
      >
        <span>coss<span class="text-muted-foreground/72">-wc</span></span>
      </a>
      <div class="ms-auto flex items-center gap-2 md:flex-1 md:justify-end">
        ${mainNav(options.navItems, options.currentPath)}
        ${searchDialog()}
        ${separator("vertical", "h-5 max-md:hidden")}
        ${modeSwitcher()}
      </div>
    </div>
  </header>`;
}

const SIDEBAR_MENU_BUTTON = cn(
  "peer/menu-button flex w-full items-center gap-2 overflow-hidden",
  "rounded-lg p-2 text-left text-sm outline-hidden ring-sidebar-ring",
  "transition-[width,height,padding] hover:bg-sidebar-accent",
  "hover:text-sidebar-accent-foreground focus-visible:ring-2",
  "active:bg-sidebar-accent active:text-sidebar-accent-foreground",
  "disabled:pointer-events-none disabled:opacity-50",
  "group-has-data-[sidebar=menu-action]/menu-item:pe-8",
  "aria-disabled:pointer-events-none aria-disabled:opacity-50",
  "data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium",
  "data-[active=true]:text-sidebar-accent-foreground",
  "data-[state=open]:hover:bg-sidebar-accent",
  "data-[state=open]:hover:text-sidebar-accent-foreground",
  "group-data-[collapsible=icon]:size-8!",
  "group-data-[collapsible=icon]:p-2! [&>span:last-child]:truncate",
  "[&>svg:not([class*='size-'])]:size-4 [&>svg]:shrink-0 h-8 text-sm",
  "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ps-3.5",
  "hover:bg-transparent active:bg-transparent",
);

export function docsSidebar(
  navGroups: NavGroupData[],
  currentPath: string,
): string {
  const groups = navGroups
    .map((group) => {
      const items = group.items
        .map((item) => {
          const active = item.url === currentPath;
          const attrs = item.external
            ? ' rel="noreferrer" target="_blank"'
            : "";
          return `<li
            class="group/menu-item relative"
            data-sidebar="menu-item"
            data-slot="sidebar-menu-item"
          >
            <a
              class="${escAttr(cn(SIDEBAR_MENU_BUTTON))}"
              data-active="${active}"
              data-sidebar="menu-button"
              data-size="default"
              data-slot="sidebar-menu-button"
              href="${escAttr(item.url)}"
              ${attrs}
            >
              ${esc(item.name)}${NEW_PAGES.includes(item.url) ? badge("New", "info") : ""}
            </a>
          </li>`;
        })
        .join("");
      const classes = cn(
        "flex h-8 shrink-0 items-center rounded-lg px-2 font-medium",
        "text-sidebar-foreground text-xs outline-hidden ring-sidebar-ring",
        "transition-[margin,opacity] duration-200 ease-linear",
        "focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0",
        "group-data-[collapsible=icon]:-mt-8",
        "group-data-[collapsible=icon]:opacity-0",
        "h-7 px-0 text-sidebar-accent-foreground",
      );
      return `<div
        class="relative flex w-full min-w-0 flex-col p-2 gap-1"
        data-sidebar="group"
        data-slot="sidebar-group"
      >
        <div
          class="${escAttr(classes)}"
          data-sidebar="group-label"
          data-slot="sidebar-group-label"
        >
          ${esc(group.name)}
        </div>
        <div
          class="w-full text-sm"
          data-sidebar="group-content"
          data-slot="sidebar-group-content"
        >
          <ul
            class="flex w-full min-w-0 flex-col gap-0.5"
            data-sidebar="menu"
            data-slot="sidebar-menu"
          >
            ${items}
          </ul>
        </div>
      </div>`;
    })
    .join("");
  const inner = `<div
    class="flex h-full flex-col gap-2 group-data-[collapsible=icon]:overflow-hidden px-4 py-2"
    data-sidebar="content"
    data-slot="sidebar-content"
  >
    <div class="h-(--top-spacing) shrink-0"></div>
    ${groups}
  </div>`;
  const classes = cn(
    "flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground",
    "sticky top-(--header-height) z-30 hidden",
    "h-[calc(100svh-var(--header-height))] bg-transparent lg:flex",
  );
  const content = scrollArea(
    inner,
    "min-h-0 flex-1",
    " data-fill data-overscroll-contain data-scroll-fade",
  );
  return `<div class="${escAttr(classes)}" data-slot="sidebar">${content}</div>`;
}

export function docsToc(toc: TocItem[]): string {
  if (!toc.length) return "";
  const links = toc
    .map(
      (item, index) => `<a
        class="relative py-1 text-[.8125rem] text-sidebar-foreground leading-4.5
          no-underline transition-colors before:absolute before:inset-y-px
          before:-left-3.25 before:w-px before:rounded-full hover:bg-transparent
          hover:text-foreground data-[active=true]:bg-transparent
          data-[depth=3]:ps-3.5 data-[depth=4]:ps-5.5
          data-[active=true]:text-foreground data-[active=true]:before:w-0.5
          data-[active=true]:before:bg-primary"
        data-active="${index === 0}"
        data-depth="${item.depth}"
        href="${escAttr(item.url)}"
      >
        ${esc(item.title)}
      </a>`,
    )
    .join("");
  return `<div class="z-10 flex flex-col gap-1 py-2 ps-6 pe-4 text-sm" data-docs-toc>
    <p class="flex h-7 items-center font-medium text-xs">On This Page</p>
    <div
      class="relative ms-3.5 flex flex-col gap-0.5 before:absolute
        before:inset-y-0 before:-left-3.25 before:w-px before:bg-border"
    >
      ${links}
    </div>
  </div>`;
}

export function siteFooter(): string {
  const linkClassName = "font-medium underline-offset-4 hover:underline";
  return `<footer class="flex flex-col gap-0.5">
    <p class="font-bold font-heading text-lg [font-variation-settings:'GEOM'_50,'opsz'_32]">
      coss<span class="text-muted-foreground/72">-wc</span>
    </p>
    <p class="text-muted-foreground text-sm">
      A web component port of
      <a class="${linkClassName}" href="https://coss.com/ui">coss ui</a> by
      coss.com and Origin UI, built on
      <a class="${linkClassName}" href="https://ui-sdk.dev">UI SDK</a>. It is
      not a coss.com project.
    </p>
  </footer>`;
}

// The lines along both sides of the page and the small squares where the header's
// line meets them.
export function pageLines(): string {
  const sides = cn(
    "container pointer-events-none absolute inset-0 z-45",
    "before:absolute before:inset-y-0 before:-left-3 before:w-px",
    "before:bg-border/64",
    "after:absolute after:inset-y-0 after:-right-3 after:w-px",
    "after:bg-border/64",
  );
  const corners = cn(
    "container pointer-events-none fixed inset-x-0 top-0 z-45",
    "h-(--header-height)",
    "before:absolute before:top-[calc(var(--header-height)-4.5px)]",
    "before:-left-[11.5px] before:z-1 before:-ml-1 before:size-2",
    "before:rounded-[2px] before:border before:border-border",
    "before:bg-popover before:bg-clip-padding before:shadow-xs/5",
    "after:absolute after:top-[calc(var(--header-height)-4.5px)]",
    "after:-right-[11.5px] after:z-1 after:-mr-1 after:size-2",
    "after:rounded-[2px] after:border after:border-border",
    "after:bg-background after:bg-clip-padding after:shadow-xs/5",
    "dark:after:bg-clip-border dark:before:bg-clip-border",
  );
  return `<div aria-hidden="true" class="${sides}"></div>
    <div aria-hidden="true" class="${corners}"></div>`;
}

// The two small squares where a section's top line meets the container.
export function sectionCorners(): string {
  const classes = cn(
    "container pointer-events-none absolute inset-0 z-50 before:absolute",
    "before:top-[-3.5px] before:-left-[11.5px] before:z-1 before:-ml-1",
    "before:size-2 before:rounded-[2px] before:border",
    "before:border-border before:bg-popover before:bg-clip-padding",
    "before:shadow-xs after:absolute after:top-[-3.5px]",
    "after:-right-[11.5px] after:z-1 after:-mr-1 after:size-2",
    "after:rounded-[2px] after:border after:border-border",
    "after:bg-background after:bg-clip-padding after:shadow-xs",
    "dark:after:bg-clip-border dark:before:bg-clip-border",
  );
  return `<div aria-hidden="true" class="${classes}"></div>`;
}

export function siteFooterFull(): string {
  const linkClassName =
    "font-medium text-foreground underline-offset-4 hover:underline";
  return `<footer
    class="relative mt-8 py-6 text-muted-foreground before:absolute
      before:inset-x-0 before:top-0 before:h-px before:bg-border/64"
  >
    ${sectionCorners()}
    <div class="container flex w-full flex-col items-center gap-3 px-4 text-center sm:px-6">
      <p class="text-balance">
        coss-wc is a free, open source port of
        <a class="${linkClassName}" href="https://coss.com/ui">coss ui</a> by
        coss.com and Origin UI, built on
        <a class="${linkClassName}" href="https://ui-sdk.dev">UI SDK</a>. It is
        not a coss.com project.
      </p>
      <p class="text-sm">MIT License</p>
    </div>
  </footer>`;
}

export function docsCopyPage(raw: string): string {
  return `<ui-button>
    <button
      ${cossButtonAttrs("outline", "xs")}
      data-copy-markdown-button
      type="button"
    >
      <span data-copy-icon>${icons.copy(undefined, 2.5)}</span>
      <span data-copied-icon hidden>${icons.tick(undefined, 2.5)}</span>
      Copy Markdown
    </button>
  </ui-button>
  <textarea hidden data-copy-markdown>${esc(raw)}</textarea>`;
}

export function apiReferenceButton(url: string): string {
  return `<ui-button>
    <a
      ${cossButtonAttrs("outline", "xs")}
      href="${escAttr(url)}"
      rel="noreferrer"
      target="_blank"
    >
      ${icons.linkSquare()}API Reference
    </a>
  </ui-button>`;
}
