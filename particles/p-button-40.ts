import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const download = root.querySelector("ui-button button");
  const progress = root.querySelector("coss-group");
  const percent = root.querySelector("[data-percent]");
  const status = root.querySelector("[data-status]");
  const cancel = root.querySelector("ui-tooltip-trigger button");
  if (!region || !download || !progress || !percent || !status || !cancel)
    return;

  const toast = createToaster();
  region.toaster = toast;

  let abort: AbortController | null = null;

  const show = (value: number) => {
    percent.textContent = `${String(value).padStart(2, "\u2007")}%`;
    status.textContent = `Generating report, ${value}% complete`;
  };
  const setDownloading = (downloading: boolean) => {
    download.classList.toggle("hidden", downloading);
    progress.classList.toggle("hidden", !downloading);
  };

  // Stands in for a request: it fails one time in five.
  const request = (signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const succeeds = Math.random() > 0.2;
      const timeout = setTimeout(() => {
        if (succeeds) resolve();
        else reject(new Error("Download failed"));
      }, 4000);
      signal.addEventListener("abort", () => {
        clearTimeout(timeout);
        reject(signal.reason);
      });
    });

  download.addEventListener("click", async () => {
    abort = new AbortController();
    const { signal } = abort;
    let value = 0;
    show(value);
    setDownloading(true);
    const interval = setInterval(() => {
      value = Math.min(99, value + Math.round(Math.random() * 8 + 2));
      show(value);
    }, 300);
    const info = toast.info("Generating report…", {
      description: "Your download will begin once ready.",
    });
    try {
      await request(signal);
    } catch {
      if (signal.aborted) {
        toast.error("Cancelled", {
          description: "Report generation was cancelled.",
        });
      } else {
        toast.error("Failed to generate report", {
          description: "Please try again later.",
        });
      }
    } finally {
      clearInterval(interval);
      toast.dismiss(info);
      setDownloading(false);
    }
  });
  cancel.addEventListener("click", () => abort?.abort());
  return () => {
    toast.dismiss();
  };
}
