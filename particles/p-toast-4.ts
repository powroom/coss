import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  root.querySelector("button")?.addEventListener("click", () => {
    const id = toast.success("Action performed", {
      description: "You can undo this action.",
      duration: 1000000,
      action: {
        label: "Undo",
        onAction: () => {
          toast.dismiss(id);
          toast.info("Action undone", {
            description: "The action has been reverted.",
          });
        },
      },
    });
  });
  return () => {
    toast.dismiss();
  };
}
