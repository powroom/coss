import { createToaster } from "@ui-sdk/web/toast";

const DEDUP_ID = "coss-demo-dedup-toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  root.querySelector("button")?.addEventListener("click", () => {
    toast.success("Saved", {
      description:
        "Repeated clicks update this toast instead of stacking another.",
      id: DEDUP_ID,
    });
  });
  return () => {
    toast.dismiss();
  };
}
