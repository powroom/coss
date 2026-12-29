import {
  apiReferenceButton,
  docsCopyPage,
  docsToc,
  siteFooter,
} from "./chrome.ts";
import type { DocPageData, TocItem } from "./doc-data.ts";
import { esc } from "./html.ts";
import { card, cardFrame, cardPanel, scrollArea } from "./ui.ts";
import { cn } from "./utils.ts";

function articleHeader(doc: DocPageData): string {
  const title = `<h1 class="scroll-m-20 font-bold font-heading text-3xl xl:text-4xl">${esc(doc.title)}</h1>`;
  const description = doc.description
    ? `<p class="text-muted-foreground sm:text-lg">${esc(doc.description)}</p>`
    : "";
  const reference = doc.links?.doc ? apiReferenceButton(doc.links.doc) : "";
  return `<div class="flex flex-col gap-2">
    <div class="flex flex-col gap-2">
      ${title}
      ${description}
    </div>
    <div class="flex items-center gap-2 pt-4">
      ${reference}
      ${docsCopyPage(doc.raw)}
    </div>
  </div>`;
}

// The middle column of a docs page: the article in a card, the footer below it.
export function docsArticle(doc: DocPageData, content: string): string {
  const article = `<div class="mx-auto w-full max-w-3xl">
    <div class="flex min-w-0 flex-col gap-8">
      ${articleHeader(doc)}
      <div class="w-full flex-1 *:data-[slot=alert]:first:mt-0">${content}</div>
    </div>
  </div>`;
  const articleCard = card(
    cardPanel(article, "px-4 py-6 sm:px-6 lg:p-8"),
    cn("max-lg:rounded-none! dark:bg-background", "max-lg:[clip-path:none]!"),
  );
  const footer = `<div class="px-4 py-6 lg:rounded-b-2xl lg:px-8">${siteFooter()}</div>`;
  const frame = cardFrame(
    `${articleCard}${footer}`,
    "border-sidebar-border shadow-lg/5 max-lg:border-none dark:bg-background",
  );
  return `<div class="relative flex w-full min-w-0 flex-1 flex-col lg:mt-8 lg:mr-4 lg:mb-8 xl:pe-72">
    ${frame}
  </div>`;
}

// The right column: the headings of the article.
export function docsTocAside(toc: TocItem[]): string {
  if (!toc.length) return "";
  const list = `<div class="flex min-h-0 flex-col gap-2 py-2">
    <div class="h-(--top-spacing) shrink-0"></div>
    ${docsToc(toc)}
  </div>`;
  return scrollArea(
    list,
    "**:data-[slot=scroll-area-scrollbar]:hidden",
    " data-overscroll-contain data-scroll-fade",
  );
}
