export function mount(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>("ui-input input");
  const button = root.querySelector<HTMLButtonElement>("ui-button button");
  const copyIcon = root.querySelector<HTMLElement>("[data-copy-icon]");
  const checkIcon = root.querySelector<HTMLElement>("[data-check-icon]");
  if (!input || !button || !copyIcon || !checkIcon) return;
  let timer: number | undefined;
  const onClick = () => {
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(input.value)
      .then(() => {
        window.clearTimeout(timer);
        copyIcon.classList.toggle("hidden", true);
        checkIcon.classList.toggle("hidden", false);
        timer = window.setTimeout(() => {
          copyIcon.classList.toggle("hidden", false);
          checkIcon.classList.toggle("hidden", true);
        }, 2000);
      })
      .catch(console.error);
  };
  button.addEventListener("click", onClick);
  return () => {
    window.clearTimeout(timer);
    button.removeEventListener("click", onClick);
  };
}
