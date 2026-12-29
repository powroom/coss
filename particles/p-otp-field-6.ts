export function mount(root: HTMLElement) {
  const otp = root.querySelector("ui-otp-input");
  const status = root.querySelector("[data-status]");
  if (!otp || !status) return;
  let timer: number | undefined;

  const clearInvalid = () => {
    window.clearTimeout(timer);
    for (const slot of otp.querySelectorAll("[aria-invalid]")) {
      slot.removeAttribute("aria-invalid");
    }
  };

  // The field drops what its pattern refuses, so this reads the text on its way in.
  const check = (text: string | null | undefined) => {
    if (!text || !/[^0-3]/.test(text)) return;
    clearInvalid();
    otp
      .querySelector("ui-otp-input-slot[data-active]")
      ?.setAttribute("aria-invalid", "true");
    status.textContent = `Unsupported characters were ignored from ${text}.`;
    timer = window.setTimeout(clearInvalid, 400);
  };

  otp.addEventListener("beforeinput", (event) => check(event.data));
  otp.addEventListener("paste", (event) => {
    check(event.clipboardData?.getData("text"));
  });
  otp.addEventListener("valuechange", () => {
    clearInvalid();
    status.textContent = "";
  });
  return () => window.clearTimeout(timer);
}
