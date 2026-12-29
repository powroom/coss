export function mount(root: HTMLElement) {
  const inner = root.querySelector("[aria-pressed]");
  const button = inner?.closest("ui-button");
  const star = inner?.querySelector("svg");
  button?.addEventListener("action", () => {
    const pressed = inner?.getAttribute("aria-pressed") === "true";
    inner?.setAttribute("aria-pressed", String(!pressed));
    star?.setAttribute("data-favorite", String(!pressed));
  });
}
