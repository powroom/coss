import { z } from "zod";

const schema = z.object({
  quantity: z.coerce
    .number({ message: "Please enter a quantity." })
    .min(1, { message: "Quantity must be at least 1." })
    .max(100, { message: "Maximum quantity is 100." }),
});

export function mount(root: HTMLElement) {
  const form = root.querySelector("form");
  const button = root.querySelector("ui-button");
  if (!form || !button) return;
  form.addEventListener("submit", (event) => event.preventDefault());
  button.addEventListener("action", (event) => {
    // A press arrives before the browser checks the fields.
    if (!form.reportValidity()) return;
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    const wait = new Promise((resolve) => window.setTimeout(resolve, 800));
    event.detail.waitUntil(wait);
    wait.then(() => {
      if (result.success) window.alert(`Quantity: ${result.data.quantity}`);
    });
  });
}
