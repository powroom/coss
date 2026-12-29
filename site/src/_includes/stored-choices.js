// Runs at the end of the page's markup, before the first paint: opens the tabs
// at the choices kept in this browser. client/config-tabs.ts keeps them in step
// from then on.
try {
  const config = JSON.parse(localStorage.getItem("config") ?? "{}");
  const choices = [
    ["[data-css-variant-switch]", config.cssVariant],
    ["[data-installation-tabs]", config.installationType],
    ["[data-pm-tabs]", config.packageManager],
  ];
  for (const [selector, value] of choices) {
    for (const tabs of document.querySelectorAll(selector)) {
      const own = (tag) =>
        [...tabs.querySelectorAll(tag)].filter(
          (element) => element.closest("ui-tabs") === tabs,
        );
      const items = own("ui-tabs-tab");
      const isChosen = (item) => item.getAttribute("value") === value;
      if (!items.some(isChosen)) continue;
      tabs.setAttribute("default-value", value);
      for (const item of items) {
        const button = item.firstElementChild;
        button.toggleAttribute("data-selected", isChosen(item));
        button.setAttribute("aria-selected", String(isChosen(item)));
        button.tabIndex = isChosen(item) ? 0 : -1;
      }
      for (const panel of own("ui-tabs-panel")) {
        panel.toggleAttribute("data-selected", isChosen(panel));
        panel.hidden = !isChosen(panel);
      }
    }
  }
} catch {
  // Storage can be unavailable (private mode, sandboxed iframe).
}
