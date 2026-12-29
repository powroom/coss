export function mount(root: HTMLElement) {
  const otp = root.querySelector<HTMLElement>("ui-otp-input");
  const field = root.querySelector<HTMLElement>("[data-otp-field]");
  const description = root.querySelector<HTMLElement>("ui-field-description");
  const slots = root.querySelectorAll<HTMLElement>("ui-otp-input-slot");
  if (!otp || !field || !description) return;

  otp.addEventListener("valuechange", (event) => {
    const value = (event as CustomEvent<{ value: string }>).detail.value;
    const valid = value === "123456";
    const invalid = value.length === 6 && !valid;
    field.toggleAttribute("invalid", invalid);
    // Hidden text would still describe the field, so next to the error it is empty.
    description.textContent = valid
      ? "Code verified."
      : invalid
        ? ""
        : "Enter `123456` to pass validation.";
    slots.forEach((slot) => {
      if (invalid) {
        slot.setAttribute("aria-invalid", "true");
      } else {
        slot.removeAttribute("aria-invalid");
      }
    });
  });
}
