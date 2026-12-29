import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const submit = root.querySelector("ui-button");
  const button = submit?.querySelector("button");
  if (!region || !submit || !button) return;

  const toast = createToaster();
  region.toaster = toast;

  let toastId: string | undefined;
  let timer: number | undefined;

  button.addEventListener("click", () => {
    if (toastId) toast.dismiss(toastId);
    submit.disabled = true;
    button.innerHTML = "<coss-spinner></coss-spinner>Submitting…";
    timer = window.setTimeout(() => {
      submit.disabled = false;
      button.textContent = "Submit";
      toastId = toast.error("Error submitting form", {
        data: { anchor: button },
        description: "The server is not responding. Please try again later.",
      });
    }, 2000);
  });

  return () => {
    window.clearTimeout(timer);
    toast.dismiss();
  };
}
