import { todayDate } from "@ui-sdk/core/date";

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<HTMLElement & { value: string | null }>(
    "ui-calendar",
  );
  if (calendar) calendar.value = todayDate();
}
