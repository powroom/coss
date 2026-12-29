export function mount(root: HTMLElement) {
  const button = root.querySelector("ui-button");
  const label = root.querySelector("button span");
  const down = root.querySelector('[data-icon="down"]');
  const up = root.querySelector('[data-icon="up"]');
  let expanded = false;
  button?.addEventListener("action", () => {
    expanded = !expanded;
    if (label) label.textContent = expanded ? "Show less" : "Show more";
    down?.classList.toggle("hidden", expanded);
    up?.classList.toggle("hidden", !expanded);
  });
}
