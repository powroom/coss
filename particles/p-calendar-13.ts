import { formatDate, todayDate } from "@ui-sdk/core/date";

type Calendar = HTMLElement & { month: string; value: string | null };
type Combobox = HTMLElement & { items: string[]; value: string | null };

const years = Array.from({ length: 2030 - 1930 + 1 }, (_, index) =>
  String(1930 + index),
);

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<Calendar>("ui-calendar");
  const month = root.querySelector("[data-month]");
  const year = root.querySelector<Combobox>("[data-year]");
  const input = root.querySelector("input");
  if (!calendar || !month || !year || !input) return;

  const show = (shown: string) => {
    month.textContent = formatDate(`${shown}-01`, "en-US", { month: "short" });
    [year.value] = shown.split("-");
  };

  year.items = years;
  calendar.value = todayDate();
  show(calendar.month);

  calendar.addEventListener("monthchange", (event) => {
    show((event as CustomEvent<{ value: string }>).detail.value);
  });
  year.addEventListener("valuechange", (event) => {
    const { value } = (event as CustomEvent<{ value: string | null }>).detail;
    if (value) calendar.month = `${value}-${calendar.month.split("-")[1]}`;
  });
  input.addEventListener("focus", () => input.select());
}
