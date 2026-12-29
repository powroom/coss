export function mount(root: HTMLElement) {
  const input = root.querySelector("input");
  const button = root.querySelector("ui-tooltip-trigger button");
  const copy = root.querySelector('[data-icon="copy"]');
  const check = root.querySelector('[data-icon="check"]');
  let timer: number | undefined;
  const onClick = () => {
    if (!input || !navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(input.value).then(() => {
      window.clearTimeout(timer);
      copy?.classList.toggle("hidden", true);
      check?.classList.toggle("hidden", false);
      timer = window.setTimeout(() => {
        copy?.classList.toggle("hidden", false);
        check?.classList.toggle("hidden", true);
      }, 2000);
    }, console.error);
  };
  button?.addEventListener("click", onClick);
  return () => {
    window.clearTimeout(timer);
    button?.removeEventListener("click", onClick);
  };
}
