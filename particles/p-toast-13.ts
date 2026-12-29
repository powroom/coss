import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const button = root.querySelector("button");
  if (!region || !button) return;

  const toast = createToaster();
  region.toaster = toast;

  button.addEventListener("click", () => {
    toast.error("Couldn't save draft", {
      data: { anchor: button, sideOffset: 6, tooltipStyle: true },
      duration: 2000,
      id: "coss-demo-anchored-save-error-toast",
    });
  });

  return () => {
    toast.dismiss();
  };
}
