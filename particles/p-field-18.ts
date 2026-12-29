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
    wait.then(() =>
      window.alert(
        `Full name: ${data.get("fullName") || ""}\nEmail: ${
          data.get("email") || ""
        }\nRole: ${data.get("role") || ""}\nNewsletter: ${data.get(
          "newsletter",
        )}`,
      ),
    );
  });
}
