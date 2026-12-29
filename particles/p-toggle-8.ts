import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const toggle = root.querySelector("ui-toggle");
  const button = root.querySelector("button");
  const anchor = root.querySelector<HTMLElement>("ui-tooltip-trigger > div");
  const tooltip = root.querySelector("[data-tooltip-text]");
  const region = root.querySelector("ui-toast-region");
  if (!toggle || !button || !anchor || !tooltip || !region) return;

  const toast = createToaster();
  region.toaster = toast;

  let toastId: string | undefined;

  toggle.addEventListener("pressedchange", (event) => {
    const bookmarked = event.detail.value;
    const label = bookmarked ? "Remove bookmark" : "Bookmark this";
    button.setAttribute("aria-label", label);
    tooltip.textContent = label;

    if (toastId) toast.dismiss(toastId);
    if (bookmarked) {
      toastId = toast.success("Bookmarked!", {
        data: { anchor, tooltipStyle: true },
        duration: 2000,
      });
    }
  });

  return () => {
    toast.dismiss();
  };
}
