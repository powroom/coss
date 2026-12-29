import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  root.querySelector("button")?.addEventListener("click", () => {
    toast.loading("Loading…", {
      description: "Please wait while we process your request.",
    });
  });
  return () => {
    toast.dismiss();
  };
}
