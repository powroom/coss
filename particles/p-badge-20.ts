export function mount(root: HTMLElement) {
  root.querySelector("button")?.addEventListener("click", () => {
    root.querySelector("coss-badge")?.remove();
  });
}
