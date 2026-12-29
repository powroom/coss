import "./coss-layers.css";
import "@generated/properties.css";
import "@generated/ui-sdk-display.css";
import "../../registry/coss/theme.css";
import "../../registry/coss/badge.css";
import "../../registry/coss/button.css";
import "../../registry/coss/collapsible.css";
import "../../registry/coss/combobox.css";
import "../../registry/coss/command.css";
import "../../registry/coss/dialog.css";
import "../../registry/coss/drawer.css";
import "../../registry/coss/input.css";
import "../../registry/coss/input-group.css";
import "../../registry/coss/kbd.css";
import "../../registry/coss/scroll-area.css";
import "../../registry/coss/tabs.css";
import "../../registry/coss/tooltip.css";
import "@generated/elements/button";
import "@generated/elements/collapsible";
import "@generated/elements/scroll-area";
import "@generated/elements/tabs";
import "@generated/elements/tooltip";
import { icons } from "../lib/icons.ts";
import { getConfig, onConfigChange, type SiteConfig } from "./config";
import { initConfigTabs } from "./config-tabs";
import { onStoredChange } from "./stored";

// The search dialog (dialog and command elements) and the mobile drawer
// stay hidden until opened, so their elements are not part of the first
// paint: they load on first intent (hover, focus, press) or when the
// browser is idle. Opening one before it has loaded waits for the module
// and then opens (initSearch, initMobileNav below).
let searchReady = false;
let searchModules: Promise<void> | undefined;

function loadSearchModules(): Promise<void> {
  searchModules ??= Promise.all([
    import("@generated/elements/dialog"),
    import("@generated/elements/command"),
  ]).then(() => {
    searchReady = true;
  });
  return searchModules;
}

let drawerReady = false;
let drawerModule: Promise<void> | undefined;

function loadDrawerModule(): Promise<void> {
  drawerModule ??= import("@generated/elements/drawer").then(() => {
    drawerReady = true;
  });
  return drawerModule;
}

type DrawerElement = HTMLElement & { open: boolean };

function initMobileNav(): void {
  const drawer = document.querySelector<DrawerElement>("ui-drawer");
  const trigger = document.querySelector<HTMLElement>(
    "ui-drawer-trigger button",
  );
  if (!drawer || !trigger) return;
  for (const type of ["pointerenter", "focusin", "pointerdown"] as const) {
    trigger.addEventListener(type, () => {
      void loadDrawerModule();
    });
  }
  trigger.addEventListener(
    "click",
    (event) => {
      if (drawerReady) return;
      event.preventDefault();
      void loadDrawerModule().then(() => {
        drawer.open = true;
      });
    },
    { capture: true },
  );
}

function initLazyLoad(): void {
  const load = (): void => {
    void loadSearchModules();
    void loadDrawerModule();
  };
  if (window.requestIdleCallback) {
    window.requestIdleCallback(load, { timeout: 2000 });
  } else {
    window.setTimeout(load, 2000);
  }
}

// --- Theme -----------------------------------------------------------------
type Theme = "light" | "dark" | "system";

function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function storedTheme(): Theme {
  try {
    const value = window.localStorage.getItem("theme");
    if (value === "light" || value === "dark" || value === "system") {
      return value;
    }
  } catch {
    // Storage can be unavailable (private mode, sandboxed iframe).
  }
  return "system";
}

function applyTheme(theme: Theme): "light" | "dark" {
  const resolved = theme === "system" ? systemTheme() : theme;
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.style.colorScheme = resolved;
  return resolved;
}

function initTheme(): void {
  applyTheme(storedTheme());
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", () => {
    if (storedTheme() === "system") applyTheme("system");
  });
  onStoredChange("theme", () => applyTheme(storedTheme()));
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const current = storedTheme();
      const resolved = current === "system" ? systemTheme() : current;
      const next: Theme = resolved === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("theme", next);
      } catch {
        // Storage can be unavailable (private mode, sandboxed iframe).
      }
      applyTheme(next);
    });
  });
}

// --- Sidebar ---------------------------------------------------------------
// The sidebar keeps its place from page to page. src/_includes/sidebar-scroll.js
// restores it before the first paint.
const SIDEBAR_KEY = "sidebar-scroll";

function initSidebar(): void {
  const viewport = document.querySelector<HTMLElement>(
    '[data-slot="sidebar"] [data-slot="scroll-area-viewport"]',
  );
  if (!viewport) return;
  viewport.addEventListener(
    "scroll",
    () => {
      try {
        window.sessionStorage.setItem(SIDEBAR_KEY, String(viewport.scrollTop));
      } catch {
        // Storage can be unavailable (private mode, sandboxed iframe).
      }
    },
    { passive: true },
  );
  onStoredChange(SIDEBAR_KEY, () => {
    viewport.scrollTop = Number(window.sessionStorage.getItem(SIDEBAR_KEY));
  });
}

// --- Kbd labels ------------------------------------------------------------
function initKbdLabels(): void {
  if (!navigator.platform.toUpperCase().includes("MAC")) return;
  document.querySelectorAll("[data-kbd-mod]").forEach((el) => {
    el.textContent = "\u2318";
  });
}

// --- Clipboard -------------------------------------------------------------
function showCopied(scope: HTMLElement): void {
  const copyIcon = scope.querySelector<HTMLElement>("[data-copy-icon]");
  const copiedIcon = scope.querySelector<HTMLElement>("[data-copied-icon]");
  if (copyIcon) copyIcon.hidden = true;
  if (copiedIcon) copiedIcon.hidden = false;
  const tooltip = scope
    .closest("ui-tooltip")
    ?.querySelector<HTMLElement>("[data-copy-tooltip]");
  const previous = tooltip?.textContent;
  if (tooltip) tooltip.textContent = "Copied";
  window.setTimeout(() => {
    if (copyIcon) copyIcon.hidden = false;
    if (copiedIcon) copiedIcon.hidden = true;
    if (tooltip && previous) tooltip.textContent = previous;
  }, 2000);
}

function copyText(value: string, scope: HTMLElement): void {
  if (!value) return;
  if (!navigator.clipboard?.writeText) return;
  void navigator.clipboard.writeText(value).then(
    () => showCopied(scope),
    (error: unknown) => {
      console.error(error);
    },
  );
}

function initCopyButtons(): void {
  document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const markdownButton = target.closest<HTMLElement>(
      "[data-copy-markdown-button]",
    );
    if (markdownButton) {
      const field =
        markdownButton.parentElement?.parentElement?.querySelector<HTMLTextAreaElement>(
          "[data-copy-markdown]",
        ) ??
        document.querySelector<HTMLTextAreaElement>("[data-copy-markdown]");
      if (field) copyText(field.value, markdownButton);
      return;
    }
    const button = target.closest<HTMLElement>("[data-copy-button]");
    if (!button) return;
    let value = button.dataset.copyValue ?? "";
    if (button.hasAttribute("data-copy-pm")) {
      const pm = getConfig().packageManager;
      const root = button.closest("div");
      value =
        root?.querySelector<HTMLElement>(`[data-pm-command="${pm}"]`)
          ?.textContent ?? "";
    }
    copyText(value, button);
  });
}

// --- Code variant ----------------------------------------------------------
function initCodeVariant(): void {
  // A code block with no counterpart of the other variant (its particle
  // has no CSS version) stays visible in both: the markup is the same.
  const applyCodeVariant = (config: SiteConfig): void => {
    document
      .querySelectorAll<HTMLElement>("[data-code-variant]")
      .forEach((el) => {
        const other = el.dataset.codeVariant === "css" ? "tailwind" : "css";
        const hasCounterpart = el.parentElement?.querySelector(
          `[data-code-variant="${other}"]`,
        );
        el.hidden = hasCounterpart
          ? el.dataset.codeVariant !== config.cssVariant
          : false;
      });
  };
  onConfigChange(applyCodeVariant);
  // Apply the stored variant to code panels on load.
  applyCodeVariant(getConfig());
}

// --- Preview / Code tabs ---------------------------------------------------
function initPreviewTabs(): void {
  document
    .querySelectorAll<HTMLElement>("[data-preview-tabs]")
    .forEach((tabs) => {
      const apply = (value: string): void => {
        const root = tabs
          .closest("div")
          ?.querySelector<HTMLElement>("[data-preview-panel-root]");
        if (!root) return;
        root.dataset.tab = value;
        root
          .querySelectorAll<HTMLElement>("[data-preview-panel]")
          .forEach((panel) => {
            panel.dataset.active = String(panel.dataset.previewPanel === value);
          });
      };
      tabs.addEventListener("valuechange", (event) => {
        apply((event as CustomEvent<{ value: string }>).detail.value);
      });
    });
}

// --- Collapsible labels ----------------------------------------------------
function initCollapsibles(): void {
  document
    .querySelectorAll<HTMLElement>("[data-code-collapsible]")
    .forEach((collapsible) => {
      collapsible.addEventListener("openchange", (event) => {
        const { value } = (event as CustomEvent<{ value: boolean }>).detail;
        collapsible
          .querySelectorAll<HTMLElement>("[data-collapsible-label]")
          .forEach((label) => {
            label.textContent = value ? "Collapse" : "Expand";
          });
      });
    });
}

// --- Search ------------------------------------------------------------------
type DialogElement = HTMLElement & { open: boolean };

function installCommandFor(item: HTMLElement): string {
  const componentName = (item.dataset.searchUrl ?? "").split("/").pop();
  const registryItem = `@coss-wc/${componentName}`;
  switch (getConfig().packageManager) {
    case "pnpm":
      return `pnpm dlx shadcn@latest add ${registryItem}`;
    case "bun":
      return `bunx --bun shadcn@latest add ${registryItem}`;
    case "yarn":
      return `yarn dlx shadcn@latest add ${registryItem}`;
    default:
      return `npx shadcn@latest add ${registryItem}`;
  }
}

type SearchEntryData = {
  group: string;
  isComponent: boolean;
  keywords?: string[];
  label: string;
  url: string;
};

let searchLoaded = false;

async function ensureSearchItems(command: HTMLElement): Promise<void> {
  if (searchLoaded) return;
  searchLoaded = true;
  const list = command.querySelector<HTMLElement>("[data-search-list]");
  if (!list) return;
  const response = await fetch("/data/search.json");
  if (!response.ok) {
    throw new Error(`search index: HTTP ${response.status}`);
  }
  const data = (await response.json()) as {
    entries: SearchEntryData[];
    navItems: Array<{ href: string; label: string }>;
  };
  const groups: Array<{ items: SearchEntryData[]; value: string }> = [];
  if (data.navItems.length > 0) {
    groups.push({
      items: data.navItems.map((item) => ({
        group: "Pages",
        isComponent: false,
        keywords: ["nav", "navigation", item.label.toLowerCase()],
        label: item.label,
        url: item.href,
      })),
      value: "Pages",
    });
  }
  const byGroup = new Map<string, SearchEntryData[]>();
  for (const entry of data.entries) {
    const items = byGroup.get(entry.group) ?? [];
    items.push(entry);
    byGroup.set(entry.group, items);
  }
  for (const [value, items] of byGroup) groups.push({ items, value });
  list.innerHTML = groups
    .map((group) => {
      const items = group.items
        .map((entry) => {
          const value = `${entry.group} ${entry.label}`;
          const keywords = entry.keywords?.length
            ? ` keywords="${entry.keywords.join(" ").replace(/"/g, "&quot;")}"`
            : "";
          const itemIcon = entry.isComponent
            ? icons.atom("mr-2 h-4 w-4 opacity-80")
            : icons.bookOpen("mr-2 h-4 w-4 opacity-80");
          return `<ui-command-item
            value="${value.replace(/"/g, "&quot;")}"
            ${keywords}
            data-search-url="${entry.url}"
            data-search-component="${entry.isComponent ? "true" : "false"}"
          >
            <span class="flex w-full items-center">
              ${itemIcon}
              <span class="flex-1">
                ${entry.label.replace(/&/g, "&amp;").replace(/</g, "&lt;")}
              </span>
            </span>
          </ui-command-item>`;
        })
        .join("");
      return `<ui-command-group>
        <ui-command-group-label>${group.value}</ui-command-group-label>
        ${items}
      </ui-command-group>`;
    })
    .join("");
}

function initSearch(): void {
  const dialog = document.querySelector<DialogElement>("[data-site-search]");
  const command = document.querySelector<HTMLElement>("[data-site-command]");
  const payload = document.querySelector<HTMLElement>("[data-search-payload]");
  const payloadText = document.querySelector<HTMLElement>(
    "[data-search-payload-text]",
  );
  if (!dialog || !command) return;

  const searchTrigger = document.querySelector<HTMLElement>(
    "[data-search-trigger]",
  );
  if (searchTrigger) {
    for (const type of ["pointerenter", "focusin", "pointerdown"] as const) {
      searchTrigger.addEventListener(type, () => {
        void loadSearchModules();
      });
    }
    searchTrigger.addEventListener(
      "click",
      (event) => {
        void loadSearchModules()
          .then(() => ensureSearchItems(command))
          .then(() => updatePayload());
        if (searchReady) return;
        event.preventDefault();
        void loadSearchModules().then(() => {
          dialog.open = true;
        });
      },
      { capture: true },
    );
  }

  let copyPayload = "";

  const updatePayload = (): void => {
    const highlighted =
      command.querySelector<HTMLElement>(
        'ui-command-item[data-highlighted="true"], ui-command-item[data-active="true"], ui-command-item[aria-selected="true"]',
      ) ?? command.querySelector<HTMLElement>("ui-command-item");
    const isComponent = highlighted?.dataset.searchComponent === "true";
    copyPayload =
      highlighted && isComponent ? installCommandFor(highlighted) : "";
    if (payload && payloadText) {
      payloadText.textContent = copyPayload;
      payload.classList.toggle("hidden", !copyPayload);
      payload.classList.toggle("flex", Boolean(copyPayload));
    }
  };

  // A preview renders in a shadow root, where only the composed path names the field.
  const isEditableTarget = (event: Event): boolean => {
    const [target] = event.composedPath();
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    return (
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT"
    );
  };

  document.addEventListener("keydown", (event) => {
    if (
      (event.key === "k" && (event.metaKey || event.ctrlKey)) ||
      event.key === "/"
    ) {
      if (isEditableTarget(event)) return;
      event.preventDefault();
      if (dialog.open) {
        dialog.open = false;
        return;
      }
      void loadSearchModules()
        .then(() => {
          dialog.open = true;
          return ensureSearchItems(command);
        })
        .then(() => updatePayload());
      return;
    }
    if (event.key === "c" && (event.metaKey || event.ctrlKey)) {
      if (dialog.open && copyPayload) copyText(copyPayload, dialog);
    }
    if (
      dialog.open &&
      (event.key.startsWith("Arrow") || event.key === "Enter")
    ) {
      window.setTimeout(updatePayload, 0);
    }
  });

  command.addEventListener("action", (event) => {
    const detail = (event as CustomEvent<unknown>).detail as
      | { value?: string }
      | string
      | undefined;
    const value = typeof detail === "string" ? detail : detail?.value;
    const item = value
      ? command.querySelector<HTMLElement>(
          `ui-command-item[value="${CSS.escape(value)}"]`,
        )
      : null;
    const url = item?.dataset.searchUrl;
    if (url) window.location.href = url;
  });

  command.addEventListener("click", (event) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>(
      "ui-command-item",
    );
    const url = item?.dataset.searchUrl;
    if (url) window.location.href = url;
  });

  const input = command.querySelector<HTMLInputElement>("[data-search-input]");
  input?.addEventListener("input", () => window.setTimeout(updatePayload, 0));
  dialog.addEventListener("openchange", (event) => {
    if ((event as CustomEvent<{ value: boolean }>).detail.value) {
      void ensureSearchItems(command).then(() => updatePayload());
    }
  });
  const list = command.querySelector<HTMLElement>("ui-command-list");
  if (list) {
    new MutationObserver(() => updatePayload()).observe(list, {
      attributes: true,
      characterData: false,
      childList: false,
      subtree: true,
    });
  }
}

initTheme();
initSidebar();
initKbdLabels();
initCopyButtons();
initConfigTabs();
initCodeVariant();
initPreviewTabs();
initCollapsibles();
initSearch();
initMobileNav();
initLazyLoad();
