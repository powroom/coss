export function mount(root: HTMLElement) {
  root.querySelector("form")?.addEventListener("submit", (event) => {
    event.preventDefault();
  });
}
