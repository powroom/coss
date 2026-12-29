import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const copyButton = root.querySelector("ui-button");
  const button = copyButton?.querySelector("button");
  if (!region || !copyButton || !button) return;

  const toast = createToaster();
  region.toaster = toast;

  const [copy, check] = button.querySelectorAll("svg");
  const timeout = 2000;
  let timer: number | undefined;
  const setCopied = (copied: boolean) => {
    copyButton.disabled = copied;
    copy?.classList.toggle("hidden", copied);
    check?.classList.toggle("hidden", !copied);
  };

  button.addEventListener("click", () => {
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText("https://coss.com").then(() => {
      window.clearTimeout(timer);
      setCopied(true);
      timer = window.setTimeout(() => setCopied(false), timeout);
      toast("Copied!", {
        data: { anchor: button, tooltipStyle: true },
        duration: timeout,
      });
    }, console.error);
  });

  return () => {
    window.clearTimeout(timer);
    toast.dismiss();
  };
}
