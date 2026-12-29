export function mount(root: HTMLElement) {
  const accordion = root.querySelector<HTMLElement & { value: string[] }>(
    "ui-accordion",
  );
  const status = root.querySelector("p");
  if (!accordion) return;
  const show = (value: string[]) => {
    if (status)
      status.textContent = `Open items: ${value.length > 0 ? value.join(", ") : "None"}`;
  };
  // A press opens one item and closes the others. `multiple` is only there for
  // the button, which opens two at once.
  accordion.addEventListener("valuechange", (event) => {
    const open = accordion.value;
    const next = (event as CustomEvent<{ value: string[] }>).detail.value;
    const pressed =
      next.find((item) => !open.includes(item)) ??
      open.find((item) => !next.includes(item));
    const value = !pressed || open[0] === pressed ? [] : [pressed];
    show(value);
    // The accordion's own change is right when it leaves the same items open.
    if (value.join() === next.join()) return;
    event.preventDefault();
    accordion.value = value;
  });
  root.querySelector("button[data-variant]")?.addEventListener("click", () => {
    const value = ["item-1", "item-2"];
    accordion.value = value;
    show(value);
  });
}
