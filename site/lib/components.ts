import { cossWcCssUrl } from "../generated/coss-css-urls.ts";
import type { CodeBlockData, ParticleMarkup, PreviewData } from "./doc-data.ts";
import { esc, escAttr } from "./html.ts";
import { icons, languageIcon } from "./icons.ts";
import { tabs, tabsList, tabsPanel, tabsTab } from "./tabs.ts";
import { cossButtonAttrs, scrollArea, separator } from "./ui.ts";
import { cn } from "./utils.ts";

// Keeps the scroll bars clear of a code block's rounded corners.
export const CODE_SCROLL_BARS = ` class="${cn(
  "**:data-[slot=scroll-area-scrollbar]:data-[orientation=horizontal]:mx-2",
  "**:data-[slot=scroll-area-scrollbar]:data-[orientation=vertical]:my-2",
)}"`;

// One file scrolls inside its frame; several scroll together.
const CODE_FILES = cn(
  "flex h-full flex-col overflow-y-auto",
  "[&:has(>figure+figure)>figure]:shrink-0",
  "[&:has(>figure+figure)_pre]:h-auto",
);

export function copyButton(
  value: string,
  className?: string,
  tooltipText = "Copy to Clipboard",
  packageManagerCopy = false,
): string {
  const classes = cn(
    "absolute top-1.5 right-1.5 z-3 size-9 opacity-70 hover:opacity-100",
    "focus-visible:opacity-100 sm:size-8",
    packageManagerCopy ? undefined : "bg-code",
    className,
  );
  const copyPm = packageManagerCopy ? " data-copy-pm" : "";
  // It stands in a <pre>, where the template's line breaks would show.
  return `<ui-tooltip class="whitespace-normal">
    <ui-tooltip-trigger>
      <ui-button>
        <button
          ${cossButtonAttrs("ghost", "icon", classes)}
          data-copy-button
          data-copy-value="${escAttr(value)}"
          ${copyPm}
          type="button"
        >
          <span class="sr-only">Copy</span>
          <span data-copy-icon>${icons.copy()}</span>
          <span data-copied-icon hidden>${icons.tick()}</span>
        </button>
      </ui-button>
    </ui-tooltip-trigger>
    <ui-tooltip-content data-slot="tooltip-content" hidden data-copy-tooltip>
      ${esc(tooltipText)}
    </ui-tooltip-content>
  </ui-tooltip>`;
}

function codeBlock(block: {
  code: string;
  language: string;
  title?: string;
  highlightedHtml: string;
  copyButton?: boolean;
}): string {
  const caption = block.title
    ? `<figcaption
      class="flex items-center gap-2 text-[.8125rem] text-code-foreground
        [&_svg]:size-4.5 [&_svg]:text-code-foreground sm:[&_svg]:size-4"
      data-language="${escAttr(block.language)}"
      data-rehype-pretty-code-title
    >
      ${languageIcon(block.language)}${esc(block.title)}
    </figcaption>`
    : "";
  const copy = block.copyButton === false ? "" : copyButton(block.code);
  const code = scrollArea(
    `<div>${block.highlightedHtml}</div>`,
    undefined,
    CODE_SCROLL_BARS,
  );
  return `<figure data-rehype-pretty-code-figure>${caption}${copy}${code}</figure>`;
}

export function codeBlocks(blocks: CodeBlockData[]): string {
  // Preview and drawer code carries no caption, matching coss, whose
  // preview source passes no title to CodeBlock.
  return blocks.map((block) => codeBlock({ ...block, title: "" })).join("");
}

const PACKAGE_MANAGERS = ["bun", "npm", "pnpm", "yarn"] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

const DEFAULT_PACKAGE_MANAGER: PackageManager = "pnpm";

export function codeBlockCommand(
  commands: Record<PackageManager, string>,
): string {
  const list = PACKAGE_MANAGERS.map((pm) =>
    tabsTab(pm, pm, pm === DEFAULT_PACKAGE_MANAGER),
  ).join("");
  const panels = PACKAGE_MANAGERS.map((pm) =>
    tabsPanel(
      pm,
      `<pre><code
        class="relative font-mono text-[.8125rem] leading-none"
        data-language="bash"
        data-pm-command="${pm}"
      >${esc(commands[pm])}</code></pre>`,
      pm === DEFAULT_PACKAGE_MANAGER,
      "mt-0 w-max px-4 py-3.5",
    ),
  ).join("");
  const content = `<div
      class="flex items-center gap-2 border-border/64 border-b px-4 py-1
        font-mono"
    >
      ${icons.computerTerminal("size-5 text-code-foreground sm:size-4")}
      ${tabsList(list)}
    </div>
    ${scrollArea(panels, undefined, CODE_SCROLL_BARS)}`;
  const command = tabs(content, DEFAULT_PACKAGE_MANAGER, {
    attrs: "data-pm-tabs",
    className: "gap-0",
  });
  const copy = copyButton("", undefined, "Copy to Clipboard", true);
  return `<div class="whitespace-normal">${command}${copy}</div>`;
}

export function cssVariantSwitch(): string {
  return tabs(
    tabsList(
      tabsTab("tailwind", "Tailwind", true) + tabsTab("css", "CSS", false),
    ),
    "tailwind",
    { attrs: "data-css-variant-switch" },
  );
}

// Parser-blocking theme sync for the Declarative Shadow DOM preview
// that follows it: sets the frame's dark class before the shadow
// stylesheet unblocks first paint, so dark previews never paint with
// light tokens. Same pattern as UI SDK's storage script (its
// server-rendering docs: write it right after the element it sets).
const PREVIEW_THEME_SYNC = `<script>
  try {
    const host = document.currentScript.previousElementSibling;
    const frame = host?.shadowRoot?.querySelector("[data-wc-frame]");
    const dark = document.documentElement.classList.contains("dark");
    frame?.classList.toggle("dark", dark);
  } catch {}
</script>`;

// Declarative Shadow DOM with the prebound markup (rendered bound at build
// time): the preview is styled and final at first paint, and wc-preview
// upgrades it in place. The plain stylesheet link blocks paint of this shadow
// tree only.
export function wcPreviewHost(
  name: string,
  markup: ParticleMarkup & { html: string },
): string {
  const cssTemplates =
    markup.cssHtml !== null && markup.cssText
      ? `<template data-wc-css-html>${markup.cssHtml}</template>
        <template data-wc-css>${esc(markup.cssText)}</template>`
      : "";
  return `<div class="contents" data-wc-preview="${escAttr(name)}">
    <template shadowrootmode="open">
      <link rel="stylesheet" href="${cossWcCssUrl}">
      <div data-wc-frame style="display:contents">${markup.html}</div>
    </template>
    ${cssTemplates}
  </div>${PREVIEW_THEME_SYNC}`;
}

export function componentPreview(
  name: string,
  data: PreviewData,
  options: {
    align?: "center" | "start" | "end";
    className?: string;
    hideCode?: boolean;
  } = {},
): string {
  const { align = "center", className, hideCode = false } = options;
  if (data.missing) {
    return `<p class="text-muted-foreground text-sm">
      Component
      <code class="relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-[.8125rem]">${esc(name)}</code>
      not found in registry.
    </p>`;
  }
  const tailwindBlocks = `<div class="${CODE_FILES}" data-code-variant="tailwind">
    ${codeBlocks(data.codeBlocks)}
  </div>`;
  // CSS-variant code blocks are fetched from /data/particles-code on
  // first switch, so docs pages do not inline both variants.
  const cssBlocks = data.css
    ? `<div
      class="${CODE_FILES}"
      data-code-variant="css"
      data-code-variant-for="${escAttr(name)}"
      hidden
    ></div>`
    : "";
  const preview = wcPreviewHost(name, {
    cssHtml: data.css?.html ?? null,
    cssText: data.css?.css ?? null,
    html: data.html,
  });
  const classes = cn(
    "group relative mt-4 mb-12 flex flex-col gap-2",
    data.className,
    className,
  );
  return `<div class="${escAttr(classes)}">
    ${previewTabsHeader(hideCode)}
    <div
      class="relative rounded-xl border not-dark:bg-card"
      data-preview-panel-root
      data-tab="preview"
    >
      <div
        class="invisible data-[active=true]:visible"
        data-active="true"
        data-preview-panel="preview"
      >
        <div
          class="flex h-[450px] w-full justify-center overflow-y-auto p-10
            data-[align=start]:items-start data-[align=end]:items-end
            data-[align=center]:items-center max-sm:px-6"
          data-align="${align}"
        >
          <div data-slot="preview">${preview}</div>
        </div>
      </div>
      <div
        class="absolute inset-0 hidden overflow-hidden data-[active=true]:block
          **:[figure]:m-0! **:[pre]:h-[450px]"
        data-active="false"
        data-preview-panel="code"
        data-slot="code"
      >
        ${tailwindBlocks}${cssBlocks}
      </div>
    </div>
  </div>`;
}

function previewTabsHeader(hideCode: boolean): string {
  const list = hideCode
    ? "<span></span>"
    : tabsList(
        tabsTab("preview", "Preview", true) + tabsTab("code", "Code", false),
      );
  return tabs(
    `<div class="flex items-center justify-between">${list}${cssVariantSwitch()}</div>`,
    "preview",
    { attrs: "data-preview-tabs" },
  );
}

export function componentSource(
  source: CodeBlockData,
  options: { title?: string; collapsible?: boolean; className?: string } = {},
): string {
  const block = codeBlock({
    code: source.code,
    highlightedHtml: source.highlightedHtml,
    language: source.language,
    title: options.title ?? source.title,
  });
  if (options.collapsible === false) {
    return `<div class="${escAttr(cn("relative", options.className))}">${block}</div>`;
  }
  return `<ui-collapsible
    data-slot="collapsible"
    class="${escAttr(cn("group/collapsible relative md:-mx-1", options.className))}"
    data-closed
    data-code-collapsible
  >
    <div class="absolute top-1.5 right-10 z-10 flex items-center">
      <ui-collapsible-trigger>
        <ui-button>
          <button
            ${cossButtonAttrs("ghost", "default", "text-muted-foreground")}
            type="button"
          >
            <span data-collapsible-label>Expand</span>
          </button>
        </ui-button>
      </ui-collapsible-trigger>
      ${separator("vertical", "mx-1.5 h-5")}
    </div>
    <div
      class="[&>figure]:md:!mx-0 relative mt-6 h-full overflow-hidden
        group-data-closed/collapsible:max-h-64 [&>figure]:mt-0"
    >
      ${block}
    </div>
    <ui-collapsible-trigger
      class="absolute inset-x-0 -bottom-2 flex h-20 cursor-pointer items-center
        justify-center rounded-b-lg bg-gradient-to-b from-transparent via-50%
        via-background to-background font-medium text-muted-foreground text-sm
        transition-colors hover:text-foreground
        group-data-open/collapsible:hidden"
      type="button"
    >
      <span data-slot="collapsible-trigger" data-collapsible-label>Expand</span>
    </ui-collapsible-trigger>
  </ui-collapsible>`;
}
