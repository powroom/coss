export function mount(root: HTMLElement) {
  const number = root.querySelector<
    HTMLElement & { format: Intl.NumberFormatOptions }
  >("ui-number-input");
  if (!number) return;
  number.format = { currency: "USD", style: "currency" };
}
