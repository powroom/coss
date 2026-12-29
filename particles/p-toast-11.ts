import { createToaster } from "@ui-sdk/web/toast";

const ERROR_TOAST_ID = "coss-demo-error-upsert";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  root.querySelector("button")?.addEventListener("click", () => {
    toast.error("Something went wrong", {
      description:
        "Repeated clicks update this toast; errors use a shake animation.",
      id: ERROR_TOAST_ID,
    });
  });
  return () => {
    toast.dismiss();
  };
}
