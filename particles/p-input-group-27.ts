export function mount(root: HTMLElement) {
  const field = root.querySelector("textarea");
  const copyButton = root.querySelector("ui-button");
  const button = copyButton?.querySelector("button");
  const copy = root.querySelector('[data-icon="copy"]');
  const check = root.querySelector('[data-icon="check"]');
  const content = root.querySelector("ui-tooltip-content");
  let timer: number | undefined;
  const onInput = () => {
    if (copyButton) copyButton.disabled = !field?.value;
  };
  const onClick = () => {
    if (!field?.value || !navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(field.value).then(() => {
      window.clearTimeout(timer);
      button?.setAttribute("aria-label", "Copied");
      copy?.classList.toggle("hidden", true);
      check?.classList.toggle("hidden", false);
      if (content) content.textContent = "Copied!";
      timer = window.setTimeout(() => {
        button?.setAttribute("aria-label", "Copy code");
        copy?.classList.toggle("hidden", false);
        check?.classList.toggle("hidden", true);
        if (content) content.textContent = "Copy to clipboard";
      }, 2000);
    }, console.error);
  };
  field?.addEventListener("input", onInput);
  button?.addEventListener("click", onClick);
  return () => {
    window.clearTimeout(timer);
    field?.removeEventListener("input", onInput);
    button?.removeEventListener("click", onClick);
  };
}
