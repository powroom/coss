import { addDays, todayDate } from "@ui-sdk/core/date";

const GOOD_PRICE_THRESHOLD = 100;

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<
    HTMLElement & { unavailable: unknown; value: string | null }
  >("ui-calendar");
  if (!calendar) return;

  const today = todayDate();
  const prices = new Map<string, number>();
  for (let day = 0; day < 180; day++) {
    prices.set(
      addDays(today, day),
      Math.floor(Math.random() * (200 - 80 + 1)) + 80,
    );
  }

  calendar.unavailable = (date: string) => !prices.has(date);
  calendar.value = today;

  // The calendar copies the day template for each new date, and this fills it in.
  const fill = () => {
    for (const day of calendar.querySelectorAll("ui-calendar-day")) {
      const label = day.querySelector("[data-label]");
      const price = day.querySelector("[data-price]");
      if (!label || !price || label.textContent) continue;
      const date = day.getAttribute("value") ?? "";
      const amount = prices.get(date);
      label.textContent = String(Number(date.slice(8)));
      if (amount === undefined) continue;
      price.id = `price-${date}`;
      price.textContent = `$${amount}`;
      price.toggleAttribute("data-good", amount < GOOD_PRICE_THRESHOLD);
      day.setAttribute("aria-describedby", price.id);
    }
  };
  fill();
  const observer = new MutationObserver(fill);
  observer.observe(calendar, { childList: true, subtree: true });
  return () => observer.disconnect();
}
