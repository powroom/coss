export function mount(root: HTMLElement) {
  const button = root.querySelector("ui-button");
  const inner = root.querySelector("button");
  button?.addEventListener("action", () => {
    const pressed = inner?.getAttribute("aria-pressed") === "true";
    inner?.setAttribute("aria-pressed", String(!pressed));
  });
}
