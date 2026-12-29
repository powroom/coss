import { addDays, todayDate } from "@ui-sdk/core/date";

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<HTMLElement & { value: string[] | null }>(
    "ui-calendar",
  );
  const today = todayDate();
  if (calendar) calendar.value = [today, addDays(today, 48)];
}
