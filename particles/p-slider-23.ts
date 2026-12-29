export function mount(root: HTMLElement) {
  const form = root.querySelector("form");
  const button = root.querySelector("ui-button");
  if (!form || !button) return;
  form.addEventListener("submit", (event) => event.preventDefault());
  button.addEventListener("action", (event) => {
    // A press arrives before the browser checks the fields.
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const wait = new Promise((resolve) => window.setTimeout(resolve, 800));
    event.detail.waitUntil(wait);
    // A range is submitted as "start/end".
    const volumes = String(data.get("volume")).split("/");
    wait.then(() => window.alert(`Volume: ${volumes.join(", ")}`));
  });
}
