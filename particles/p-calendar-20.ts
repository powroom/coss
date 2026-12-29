import { addDays, addMonths, addYears, todayDate } from "@ui-sdk/core/date";

type Calendar = HTMLElement & {
  month: string;
  unavailable: unknown;
  value: string | null;
};

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<Calendar>("ui-calendar");
  if (!calendar) return;

  const today = todayDate();
  const presets: Record<string, string> = {
    "last-month": addMonths(today, -1),
    "last-week": addDays(today, -7),
    "last-year": addYears(today, -1),
    today,
    yesterday: addDays(today, -1),
  };

  calendar.unavailable = { after: today };
  calendar.value = today;
  for (const [name, date] of Object.entries(presets)) {
    root
      .querySelector(`[data-preset="${name}"]`)
      ?.addEventListener("click", () => {
        calendar.value = date;
        calendar.month = date.slice(0, 7);
      });
  }
}
