import { escAttr, type HtmlChild, rawHtml } from "./html.ts";
import { cn } from "./utils.ts";

// Presentational pieces rendered as static HTML. Interactive behaviour
// comes from coss-wc web components where the chrome needs it.

export function separator(
  orientation: "horizontal" | "vertical" = "horizontal",
  className?: string,
  extraAttrs = "",
): string {
  const classes = cn(
    "shrink-0 bg-border data-[orientation=horizontal]:h-px",
    "data-[orientation=horizontal]:w-full",
    "data-[orientation=vertical]:w-px",
    "data-[orientation=vertical]:not-[[class^='h-']]:not-[[class*='_h-']]:self-stretch",
    className,
  );
  return `<div class="${escAttr(classes)}" data-orientation="${orientation}" data-slot="separator" role="separator"${extraAttrs}></div>`;
}

export function kbd(
  children: HtmlChild,
  className?: string,
  group = false,
): string {
  if (group) {
    return `<kbd class="${escAttr(cn("inline-flex items-center gap-1", className))}" data-slot="kbd-group">${rawHtml(children)}</kbd>`;
  }
  const classes = cn(
    "pointer-events-none inline-flex h-5 min-w-5 select-none items-center",
    "justify-center gap-1 rounded-[.25rem] bg-muted px-1 font-medium",
    "font-sans text-muted-foreground text-xs",
    "[&_svg:not([class*='size-'])]:size-3",
    className,
  );
  return `<kbd class="${escAttr(classes)}" data-slot="kbd">${rawHtml(children)}</kbd>`;
}

const BADGE_BASE = cn(
  "relative inline-flex shrink-0 items-center justify-center gap-1",
  "whitespace-nowrap rounded-sm border border-transparent font-medium",
  "outline-none transition-shadow focus-visible:ring-2",
  "focus-visible:ring-ring focus-visible:ring-offset-1",
  "focus-visible:ring-offset-background disabled:pointer-events-none",
  "disabled:opacity-64 [&_svg:not([class*='opacity-'])]:opacity-80",
  "[&_svg:not([class*='size-'])]:size-3.5",
  "sm:[&_svg:not([class*='size-'])]:size-3 [&_svg]:pointer-events-none",
  "[&_svg]:shrink-0 [button&,a&]:cursor-pointer",
  "[button&,a&]:pointer-coarse:after:absolute",
  "[button&,a&]:pointer-coarse:after:size-full",
  "[button&,a&]:pointer-coarse:after:min-h-11",
  "[button&,a&]:pointer-coarse:after:min-w-11",
);

export function badge(
  children: HtmlChild,
  variant: "info" | "success" | "secondary" | "default" = "default",
  className?: string,
): string {
  const variantClass = {
    default:
      "bg-primary text-primary-foreground [button&,a&]:hover:bg-primary/90",
    info: "bg-info/8 text-info-foreground dark:bg-info/16",
    secondary:
      "bg-secondary text-secondary-foreground [button&,a&]:hover:bg-secondary/90",
    success: "bg-success/8 text-success-foreground dark:bg-success/16",
  }[variant];
  const classes = cn(
    BADGE_BASE,
    "h-5.5 min-w-5.5 px-[calc(--spacing(1)-1px)] text-sm sm:h-4.5",
    "sm:min-w-4.5 sm:text-xs",
    variantClass,
    className,
  );
  return `<span class="${escAttr(classes)}" data-slot="badge">${rawHtml(children)}</span>`;
}

export function cardFrame(
  children: HtmlChild,
  className?: string,
  slotAttrs = "",
): string {
  const classes = cn(
    "relative flex flex-col rounded-2xl border bg-card",
    "not-dark:bg-clip-padding text-card-foreground shadow-xs/5",
    "[--clip-bottom:-1rem] [--clip-top:-1rem] before:pointer-events-none",
    "before:absolute before:inset-0",
    "before:rounded-[calc(var(--radius-2xl)-1px)] before:bg-muted/72",
    "before:shadow-[0_1px_--theme(--color-black/4%)]",
    "has-data-[slot=table-container]:overflow-hidden",
    "*:data-[slot=card]:-m-px *:data-[slot=table-container]:-m-px",
    "*:data-[slot=table-container]:w-[calc(100%+2px)]",
    "*:not-first:data-[slot=card]:rounded-t-xl",
    "*:not-last:data-[slot=card]:rounded-b-xl",
    "*:data-[slot=card]:bg-clip-padding *:data-[slot=card]:shadow-none",
    "*:data-[slot=card]:before:hidden",
    "*:not-first:data-[slot=card]:before:rounded-t-[calc(var(--radius-xl)-1px)]",
    "*:not-last:data-[slot=card]:before:rounded-b-[calc(var(--radius-xl)-1px)]",
    "dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
    "*:data-[slot=card]:[clip-path:inset(var(--clip-top)_1px_var(--clip-bottom)_1px_round_calc(var(--radius-2xl)-1px))]",
    "*:data-[slot=card]:last:[--clip-bottom:1px]",
    "*:data-[slot=card]:first:[--clip-top:1px]",
    className,
  );
  return `<div class="${escAttr(classes)}" data-slot="card-frame"${slotAttrs}>${rawHtml(children)}</div>`;
}

export function card(children: HtmlChild, className?: string): string {
  const classes = cn(
    "relative flex flex-col rounded-2xl border bg-card",
    "not-dark:bg-clip-padding text-card-foreground shadow-xs/5",
    "before:pointer-events-none before:absolute before:inset-0",
    "before:rounded-[calc(var(--radius-2xl)-1px)]",
    "before:shadow-[0_1px_--theme(--color-black/4%)]",
    "dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
    className,
  );
  return `<div class="${escAttr(classes)}" data-slot="card">${rawHtml(children)}</div>`;
}

export function cardPanel(children: HtmlChild, className?: string): string {
  const classes = cn(
    "flex-1 p-6",
    "in-[[data-slot=card]:has(>[data-slot=card-header]:not(.border-b))]:pt-0",
    "in-[[data-slot=card]:has(>[data-slot=card-footer]:not(.border-t))]:pb-0",
    className,
  );
  return `<div class="${escAttr(classes)}" data-slot="card-panel">${rawHtml(children)}</div>`;
}

export function cardFrameHeader(
  children: HtmlChild,
  className?: string,
): string {
  const classes = cn(
    "relative flex grid auto-rows-min grid-rows-[auto_auto] flex-col",
    "items-start gap-x-4 px-6 py-4",
    "has-data-[slot=card-frame-action]:grid-cols-[1fr_auto]",
    className,
  );
  return `<div class="${escAttr(classes)}" data-slot="card-frame-header">${rawHtml(children)}</div>`;
}

export function cardFrameFooter(
  children: HtmlChild,
  className?: string,
): string {
  return `<div class="${escAttr(cn("px-6 py-4", className))}" data-slot="card-frame-footer">${rawHtml(children)}</div>`;
}

type CossButtonVariant =
  | "default"
  | "destructive"
  | "destructive-outline"
  | "ghost"
  | "link"
  | "outline"
  | "secondary";
type CossButtonSize =
  | "default"
  | "icon"
  | "icon-lg"
  | "icon-sm"
  | "icon-xl"
  | "icon-xs"
  | "lg"
  | "sm"
  | "xl"
  | "xs";

// The native element inside a <ui-button>. data-slot is the one UI SDK writes
// on upgrade, so the button looks the same from the first paint.
export function cossButtonAttrs(
  variant: CossButtonVariant = "default",
  size: CossButtonSize = "default",
  className?: string,
): string {
  return `data-slot="button"${className ? ` class="${escAttr(className)}"` : ""} data-variant="${variant}" data-size="${size}"`;
}

// UI SDK shows a bar once it has measured an overflow.
function scrollBar(orientation: "vertical" | "horizontal"): string {
  return `<ui-scroll-area-scrollbar
    data-slot="scroll-area-scrollbar"
    orientation="${orientation}"
    data-orientation="${orientation}"
    style="display: none"
  >
    <ui-scroll-area-thumb data-slot="scroll-area-thumb"></ui-scroll-area-thumb>
  </ui-scroll-area-scrollbar>`;
}

export function scrollArea(
  children: HtmlChild,
  className?: string,
  attrs = "",
): string {
  // data-slot and the styles that make it scroll are the ones UI SDK writes on
  // upgrade, so the area looks and scrolls the same from the first paint, as in
  // the prebound preview markup.
  return `<ui-scroll-area
    data-slot="scroll-area"
    style="position: relative"
    ${className ? ` class="${escAttr(className)}"` : ""}${attrs}
  >
    <ui-scroll-area-viewport
      data-slot="scroll-area-viewport"
      style="overflow: auto; scrollbar-width: none"
    >
      <ui-scroll-area-content data-slot="scroll-area-content">
        ${rawHtml(children)}
      </ui-scroll-area-content>
    </ui-scroll-area-viewport>
    ${scrollBar("vertical")}${scrollBar("horizontal")}
    <ui-scroll-area-corner
      data-slot="scroll-area-corner"
      style="display: none"
    ></ui-scroll-area-corner>
  </ui-scroll-area>`;
}
