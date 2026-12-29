import { clampDate, monthNames, todayDate } from "@ui-sdk/core/date";

type Calendar = HTMLElement & {
  max: string;
  min: string;
  month: string;
  value: string | null;
};
type Select = HTMLElement & {
  items: (string | { disabled: boolean; label: string; value: string })[];
  value: string | null;
};

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<Calendar>("ui-calendar");
  const month = root.querySelector<Select>("[data-month]");
  const year = root.querySelector<Select>("[data-year]");
  if (!calendar || !month || !year) return;

  const today = todayDate();
  const thisYear = Number(today.slice(0, 4));

  // The months before July 1980 cannot be chosen.
  const show = (shown: string) => {
    const [shownYear, shownMonth] = shown.split("-");
    month.items = monthNames("en-US", "short").map((label, index) => {
      const value = String(index + 1).padStart(2, "0");
      return {
        disabled: `${shownYear}-${value}-01` < calendar.min,
        label,
        value,
      };
    });
    month.value = shownMonth;
    year.value = shownYear;
  };

  year.items = Array.from({ length: thisYear - 1980 + 1 }, (_, index) =>
    String(1980 + index),
  );
  calendar.max = `${thisYear}-12-31`;
  calendar.value = today;
  show(calendar.month);

  calendar.addEventListener("monthchange", (event) => {
    show((event as CustomEvent<{ value: string }>).detail.value);
  });
  month.addEventListener("valuechange", (event) => {
    const { value } = (event as CustomEvent<{ value: string | null }>).detail;
    if (value) calendar.month = `${calendar.month.split("-")[0]}-${value}`;
  });
  year.addEventListener("valuechange", (event) => {
    const { value } = (event as CustomEvent<{ value: string | null }>).detail;
    if (!value) return;
    calendar.month = clampDate(
      `${value}-${calendar.month.split("-")[1]}-01`,
      calendar.min,
    ).slice(0, 7);
    show(calendar.month);
  });
}
