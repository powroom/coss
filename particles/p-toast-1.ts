import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  root.querySelector("button")?.addEventListener("click", () => {
    toast("Event has been created", {
      description: "Monday, January 3rd at 6:00pm",
    });
  });
  return () => {
    toast.dismiss();
  };
}
