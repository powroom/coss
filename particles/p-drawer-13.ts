export function mount(root: HTMLElement) {
  for (const item of root.querySelectorAll("[data-slot='drawer-menu-item']")) {
    item.addEventListener("click", () => {
      const drawer = item.closest<HTMLElement & { open: boolean }>("ui-drawer");
      if (drawer) drawer.open = false;
    });
  }
}
