import {
  getConfig,
  onConfigChange,
  setConfig,
  type SiteConfig,
} from "./config";

type TabsElement = HTMLElement & { value: string };

// The choice each kind of tabs shows and changes.
const CHOICES: Record<string, keyof SiteConfig> = {
  "[data-pm-tabs]": "packageManager",
  "[data-installation-tabs]": "installationType",
  "[data-css-variant-switch]": "cssVariant",
};

export function syncConfigTabs(root: ParentNode): void {
  const config = getConfig();
  for (const [selector, key] of Object.entries(CHOICES)) {
    root.querySelectorAll<TabsElement>(selector).forEach((tabs) => {
      tabs.value = config[key];
    });
  }
}

export function initConfigTabs(): void {
  syncConfigTabs(document);
  onConfigChange(() => syncConfigTabs(document));
  // UI SDK events do not bubble. Capture covers tabs added later too, as in the gallery's drawer.
  document.addEventListener(
    "valuechange",
    (event) => {
      const tabs = event.target as Element;
      const { value } = (event as CustomEvent<{ value: string }>).detail;
      for (const [selector, key] of Object.entries(CHOICES)) {
        if (tabs.matches(selector)) setConfig({ [key]: value });
      }
    },
    { capture: true },
  );
}
