import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  const download = root.querySelector("ui-button");
  const button = download?.querySelector("button");
  if (!download || !button) return;
  const idleHTML = button.innerHTML;
  let isGenerating = false;
  let progress = 0;
  let abortController: AbortController | null = null;
  let timer: number | undefined;

  const showProgress = () => {
    const pct = progress.toString().padStart(2, "\u2007");
    button.innerHTML = `Loading… <span class="tabular-nums">${pct}%</span>`;
  };

  button.addEventListener("click", () => {
    if (isGenerating) return;
    isGenerating = true;
    progress = 0;
    download.disabled = true;
    showProgress();
    abortController = new AbortController();
    timer = window.setInterval(() => {
      progress = Math.min(99, progress + Math.round(Math.random() * 8 + 2));
      showProgress();
    }, 300);

    const toastId = toast.loading("Generating report…", {
      description: "Your download will begin once ready.",
      action: {
        label: "Cancel",
        dismiss: false,
        onAction: () => abortController?.abort(),
      },
    });

    const work = new Promise<string>((resolve, reject) => {
      const shouldSucceed = Math.random() > 0.2;
      const timeoutId = window.setTimeout(() => {
        if (shouldSucceed) {
          resolve("Report ready");
        } else {
          reject(new Error("Generation failed"));
        }
      }, 4000);
      abortController?.signal.addEventListener("abort", () => {
        window.clearTimeout(timeoutId);
        reject(new DOMException("Cancelled", "AbortError"));
      });
    });

    work
      .then(() => {
        toast.update(toastId, {
          action: undefined,
          description: "Your file is now downloading.",
          title: "Download started",
          type: "success",
        });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          toast.update(toastId, {
            action: undefined,
            description: "Report generation was cancelled.",
            title: "Cancelled",
            type: "info",
          });
        } else {
          toast.update(toastId, {
            action: undefined,
            description: "Please try again later.",
            title: "Failed to generate report",
            type: "error",
          });
        }
      })
      .finally(() => {
        if (timer !== undefined) window.clearInterval(timer);
        timer = undefined;
        isGenerating = false;
        progress = 0;
        abortController = null;
        download.disabled = false;
        button.innerHTML = idleHTML;
      });
  });

  return () => {
    if (timer !== undefined) window.clearInterval(timer);
    toast.dismiss();
  };
}
