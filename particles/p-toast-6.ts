import { createToaster } from "@ui-sdk/web/toast";

const TEXTS = [
  "Short message.",
  "A bit longer message that spans two lines.",
  "This is a longer description that intentionally takes more vertical space to demonstrate stacking with varying heights.",
  "An even longer description that should span multiple lines so we can verify the clamped collapsed height and smooth expansion animation when hovering or focusing the viewport.",
];

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  let count = 0;
  root.querySelector("button")?.addEventListener("click", () => {
    count += 1;
    const description = TEXTS[Math.floor(Math.random() * TEXTS.length)];
    toast(`Toast ${count} created`, { description });
  });
  return () => {
    toast.dismiss();
  };
}
