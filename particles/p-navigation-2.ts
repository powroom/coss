export function mount(root: HTMLElement) {
  const links = root.querySelectorAll<HTMLAnchorElement>("nav > a");
  for (const link of links) {
    link.addEventListener("click", () => {
      for (const other of links) other.removeAttribute("aria-current");
      link.setAttribute("aria-current", "page");
    });
  }
}
