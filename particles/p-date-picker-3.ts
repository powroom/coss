import {
  clampDate,
  endOfMonth,
  formatDateToParts,
  monthNames,
  todayDate,
} from "@ui-sdk/core/date";

type Calendar = HTMLElement & {
  max: string;
  month: string;
  value: string | null;
};
type Combobox = HTMLElement & {
  items: (string | { disabled: boolean; label: string; value: string })[];
  value: string | null;
};

// The day as an ordinal, like date-fns "PPP": "December 21st, 2026".
const ordinal = new Intl.PluralRules("en-US", { type: "ordinal" });
const suffixes: Record<string, string> = {
  few: "rd",
  one: "st",
  other: "th",
  two: "nd",
};
const formatDay = (date: string) =>
  formatDateToParts(date, "en-US", { dateStyle: "long" })
    .map(({ type, value }) =>
      type === "day"
        ? `${value}${suffixes[ordinal.select(Number(value))]}`
        : value,
    )
    .join("");

export function mount(root: HTMLElement) {
  const popover = root.querySelector("ui-popover");
  const calendar = root.querySelector<Calendar>("ui-calendar");
  const label = root.querySelector("ui-popover-trigger span");
  const month = root.querySelector<Combobox>("[data-month]");
  const year = root.querySelector<Combobox>("[data-year]");
  if (!popover || !calendar || !label || !month || !year) return;

  const lastDay = endOfMonth(todayDate());
  const thisYear = Number(lastDay.slice(0, 4));

  // The months after this one cannot be chosen.
  const show = (shown: string) => {
    const [shownYear, shownMonth] = shown.split("-");
    month.items = monthNames("en-US", "short").map((name, index) => {
      const value = String(index + 1).padStart(2, "0");
      return {
        disabled: `${shownYear}-${value}-01` > lastDay,
        label: name,
        value,
      };
    });
    month.value = shownMonth;
    year.value = shownYear;
  };

  year.items = Array.from({ length: thisYear - 1900 + 1 }, (_, index) =>
    String(1900 + index),
  );
  calendar.max = lastDay;
  show(calendar.month);

  calendar.addEventListener("valuechange", (event) => {
    const { value } = (event as CustomEvent<{ value: string | null }>).detail;
    label.textContent = value ? formatDay(value) : "Pick a date";
  });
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
      null,
      lastDay,
    ).slice(0, 7);
    show(calendar.month);
  });
  for (const input of root.querySelectorAll("input")) {
    input.addEventListener("focus", () => input.select());
  }
  // Every time the popover opens, the calendar starts at the chosen date's month.
  popover.addEventListener("openchange", (event) => {
    if ((event as CustomEvent<{ value: boolean }>).detail.value) {
      calendar.month = (calendar.value ?? todayDate()).slice(0, 7);
      show(calendar.month);
    }
  });
}
