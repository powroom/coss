import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  const buttons = root.querySelectorAll("button");
  buttons[0]?.addEventListener("click", () => {
    toast.success("Success!", { description: "Your changes have been saved." });
  });
  buttons[1]?.addEventListener("click", () => {
    toast.error("Uh oh! Something went wrong.", {
      description: "There was a problem with your request.",
    });
  });
  buttons[2]?.addEventListener("click", () => {
    toast.info("Heads up!", {
      description: "You can add components to your app using the cli.",
    });
  });
  buttons[3]?.addEventListener("click", () => {
    toast.warning("Warning!", {
      description: "Your session is about to expire.",
    });
  });
  return () => {
    toast.dismiss();
  };
}
