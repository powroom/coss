export function mount(root: HTMLElement) {
  const form = root.querySelector("form");
  const button = root.querySelector("ui-button");
  const combobox = root.querySelector("ui-combobox");
  const input = root.querySelector<HTMLInputElement>("ui-combobox-input input");
  if (!form || !button || !combobox || !input) return;
  // The placeholder shows only while nothing is chosen.
  combobox.addEventListener("valuechange", (event) => {
    input.placeholder = (event.detail.value as string[]).length
      ? ""
      : "Select items…";
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  button.addEventListener("action", (event) => {
    // A press arrives before the browser checks the fields.
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const wait = new Promise((resolve) => window.setTimeout(resolve, 800));
    event.detail.waitUntil(wait);
    wait.then(() =>
      window.alert(`Favorite items: ${data.getAll("items").join(", ")}`),
    );
  });
}
