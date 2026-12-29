export function mount(root: HTMLElement) {
  const input = root.querySelector("input");
  const button = root.querySelector("ui-tooltip-trigger button");
  const eye = root.querySelector('[data-icon="eye"]');
  const eyeOff = root.querySelector('[data-icon="eye-off"]');
  const content = root.querySelector("ui-tooltip-content");
  button?.addEventListener("click", () => {
    if (!input || !button) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.setAttribute("aria-label", show ? "Hide password" : "Show password");
    eye?.classList.toggle("hidden", show);
    eyeOff?.classList.toggle("hidden", !show);
    if (content) content.textContent = show ? "Hide password" : "Show password";
  });
}
