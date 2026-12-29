import {
  addDays,
  addMonths,
  endOfMonth,
  startOfMonth,
  todayDate,
} from "@ui-sdk/core/date";

type Calendar = HTMLElement & {
  month: string;
  unavailable: unknown;
  value: string[] | null;
};

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<Calendar>("ui-calendar");
  if (!calendar) return;

  const today = todayDate();
  const yesterday = addDays(today, -1);
  const lastMonth = addMonths(today, -1);
  const thisYear = Number(today.slice(0, 4));
  const last7Days = [addDays(today, -6), today];
  const presets: Record<string, string[]> = {
    "last-30-days": [addDays(today, -29), today],
    "last-7-days": last7Days,
    "last-month": [startOfMonth(lastMonth), endOfMonth(lastMonth)],
    "last-year": [`${thisYear - 1}-01-01`, `${thisYear - 1}-12-31`],
    "month-to-date": [startOfMonth(today), today],
    today: [today, today],
    "year-to-date": [`${thisYear}-01-01`, today],
    yesterday: [yesterday, yesterday],
  };

  calendar.unavailable = { after: today };
  calendar.value = last7Days;
  calendar.month = today.slice(0, 7);
  for (const [name, range] of Object.entries(presets)) {
    root
      .querySelector(`[data-preset="${name}"]`)
      ?.addEventListener("click", () => {
        calendar.value = range;
        calendar.month = range[1].slice(0, 7);
      });
  }
}
