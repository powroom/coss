export function mount(root: HTMLElement) {
  root.querySelector("ui-button")?.addEventListener("action", (event) => {
    event.detail.waitUntil(
      new Promise((resolve) => window.setTimeout(resolve, 1000)),
    );
  });
}
