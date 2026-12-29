import { monthNames, todayDate } from "@ui-sdk/core/date";

type Calendar = HTMLElement & { month: string; value: string | null };
type Combobox = HTMLElement & {
  items: (string | { label: string; value: string })[];
  value: string | null;
};

const months = monthNames("en-US", "short").map((label, index) => ({
  label,
  value: String(index + 1).padStart(2, "0"),
}));
const years = Array.from({ length: 2030 - 1930 + 1 }, (_, index) =>
  String(1930 + index),
);

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<Calendar>("ui-calendar");
  const month = root.querySelector<Combobox>("[data-month]");
  const year = root.querySelector<Combobox>("[data-year]");
  if (!calendar || !month || !year) return;

  const show = (shown: string) => {
    [year.value, month.value] = shown.split("-");
  };

  month.items = months;
  year.items = years;
  calendar.value = todayDate();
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
    if (value) calendar.month = `${value}-${calendar.month.split("-")[1]}`;
  });
  for (const input of root.querySelectorAll("input")) {
    input.addEventListener("focus", () => input.select());
  }
}
