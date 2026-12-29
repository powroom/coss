export function mount(root: HTMLElement) {
  for (const form of root.querySelectorAll("form")) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
    });
  }
}
