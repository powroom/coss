import { escAttr } from "./html.ts";
import { cn } from "./utils.ts";

// Tabs carry the state UI SDK writes once it runs, so the chosen tab, its
// indicator and its panel are right from the first paint (UI SDK's
// server-rendering guide). A choice kept in the browser is applied before the
// first paint by src/_includes/stored-choices.js.
const STATE = 'data-orientation="horizontal" data-activation-direction="none"';

export function tabs(
  children: string,
  value: string,
  options: { attrs?: string; className?: string } = {},
): string {
  const className = options.className
    ? `class="${escAttr(options.className)}"`
    : "";
  return `<ui-tabs
    data-slot="tabs"
    default-value="${escAttr(value)}"
    ${STATE}
    ${options.attrs ?? ""}
    ${className}
  >
    ${children}
  </ui-tabs>`;
}

export function tabsList(children: string, className?: string): string {
  const classes = cn(
    "bg-transparent p-0 *:data-[slot=tabs-indicator]:rounded-lg",
    "*:data-[slot=tabs-indicator]:bg-accent",
    "*:data-[slot=tabs-indicator]:dark:bg-input",
    "*:data-[slot=tabs-indicator]:shadow-none",
    className,
  );
  return `<ui-tabs-list
    data-slot="tabs-list"
    role="tablist"
    ${STATE}
    class="${escAttr(classes)}"
  >
    ${children}
    <ui-tabs-indicator
      data-slot="tabs-indicator"
      role="presentation"
      ${STATE}
    ></ui-tabs-indicator>
  </ui-tabs-list>`;
}

export function tabsTab(
  value: string,
  label: string,
  selected: boolean,
  className?: string,
): string {
  return `<ui-tabs-tab
    value="${escAttr(value)}"
    role="none"
    class="${escAttr(cn("rounded-lg", className))}"
  >
    <button
      data-slot="tabs-tab"
      type="button"
      role="tab"
      tabindex="${selected ? 0 : -1}"
      aria-selected="${selected}"
      ${selected ? "data-selected" : ""}
      ${STATE}
      class="rounded-lg"
    >
      ${label}
    </button>
  </ui-tabs-tab>`;
}

export function tabsPanel(
  value: string,
  children: string,
  selected: boolean,
  className?: string,
): string {
  const state = selected ? `role="tabpanel" data-selected ${STATE}` : "hidden";
  return `<ui-tabs-panel
    data-slot="tabs-panel"
    value="${escAttr(value)}"
    class="${escAttr(className ?? "")}"
    ${state}
  >
    ${children}
  </ui-tabs-panel>`;
}
