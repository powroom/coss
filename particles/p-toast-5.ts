import { createToaster } from "@ui-sdk/web/toast";

export function mount(root: HTMLElement) {
  const region = root.querySelector("ui-toast-region");
  const toast = createToaster();
  if (region) region.toaster = toast;
  root.querySelector("button")?.addEventListener("click", () => {
    const promise = new Promise<string>((resolve, reject) => {
      const shouldSucceed = Math.random() > 0.3;
      setTimeout(() => {
        if (shouldSucceed) {
          resolve("Data loaded successfully");
        } else {
          reject(new Error("Failed to load data"));
        }
      }, 2000);
    });
    promise.catch(() => {
      // The promise toast already presents the failure.
    });
    toast.promise(promise, {
      error: () => ({
        description: "Please try again.",
        title: "Something went wrong",
      }),
      loading: {
        description: "The promise is loading.",
        title: "Loading…",
      },
      success: (data: string) => ({
        description: `Success: ${data}`,
        title: "This is a success toast!",
      }),
    });
  });
  return () => {
    toast.dismiss();
  };
}
