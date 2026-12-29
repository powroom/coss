import { isISODate, todayDate } from "@ui-sdk/core/date";

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<
    HTMLElement & { month: string; value: string | null }
  >("ui-calendar");
  const input = root.querySelector("input");
  if (!calendar || !input) return;
  calendar.value = todayDate();
  input.value = todayDate();
  calendar.addEventListener("valuechange", (event) => {
    input.value =
      (event as CustomEvent<{ value: string | null }>).detail.value ?? "";
  });
  input.addEventListener("input", () => {
    if (isISODate(input.value)) {
      calendar.value = input.value;
      calendar.month = input.value.slice(0, 7);
    } else if (!input.value) {
      calendar.value = null;
    }
  });
}
