export function mount(root: HTMLElement) {
  const field = root.querySelector("input");
  const loader = root.querySelector('[data-icon="loader"]');
  const search = root.querySelector('[data-icon="search"]');
  let timer: number | undefined;
  const onInput = () => {
    window.clearTimeout(timer);
    if (field?.value) {
      loader?.classList.toggle("hidden", false);
      search?.classList.toggle("hidden", true);
      timer = window.setTimeout(() => {
        loader?.classList.toggle("hidden", true);
        search?.classList.toggle("hidden", false);
      }, 500);
    } else {
      loader?.classList.toggle("hidden", true);
      search?.classList.toggle("hidden", false);
    }
  };
  field?.addEventListener("input", onInput);
  return () => {
    window.clearTimeout(timer);
    field?.removeEventListener("input", onInput);
  };
}
