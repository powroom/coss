export function mount(root: HTMLElement) {
  const button = root.querySelector("ui-button");
  const inner = root.querySelector("button");
  const copy = root.querySelector('[data-icon="copy"]');
  const check = root.querySelector('[data-icon="check"]');
  let timer: number | undefined;
  const onAction = () => {
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText("Text copied!").then(() => {
      window.clearTimeout(timer);
      inner?.setAttribute("aria-label", "Copied");
      copy?.classList.toggle("hidden", true);
      check?.classList.toggle("hidden", false);
      timer = window.setTimeout(() => {
        inner?.setAttribute("aria-label", "Copy to clipboard");
        copy?.classList.toggle("hidden", false);
        check?.classList.toggle("hidden", true);
      }, 2000);
    }, console.error);
  };
  button?.addEventListener("action", onAction);
  return () => {
    window.clearTimeout(timer);
    button?.removeEventListener("action", onAction);
  };
}
