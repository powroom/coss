import { todayDate } from "@ui-sdk/core/date";

const times = Array.from({ length: 96 }, (_, i) => {
  const hours = String(Math.floor(i / 4)).padStart(2, "0");
  const minutes = String((i % 4) * 15).padStart(2, "0");
  return `${hours}:${minutes}`;
});

function parseTime(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const colonMatch = /^(\d{1,2}):(\d{1,2})$/.exec(trimmed);
  if (colonMatch) {
    const hours = Number(colonMatch[1]);
    const minutes = Number(colonMatch[2]);
    if (hours > 23 || minutes > 59) return null;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 0 || digits.length > 4) return null;
  let hours: number;
  let minutes: number;
  if (digits.length <= 2) {
    hours = Number(digits);
    minutes = 0;
  } else if (digits.length === 3) {
    // 215 is 02:15.
    hours = Number(digits[0]);
    minutes = Number(digits.slice(1));
  } else {
    // 2150 is 21:50.
    hours = Number(digits.slice(0, 2));
    minutes = Number(digits.slice(2));
  }
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

// What is shown while typing: 215 as 2:15, so one more digit can still make 21:50.
function formatTimeInput(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  if (digits.length === 3) {
    const minutes = Number(digits.slice(1));
    if (minutes <= 59) return `${digits[0]}:${digits.slice(1)}`;
    return digits;
  }
  return parseTime(digits) ?? digits;
}

function matchesTime(item: string, query: string) {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  if (item.toLowerCase().startsWith(trimmed)) return true;
  const itemDigits = item.replace(/\D/g, "");
  const queryDigits = trimmed.replace(/\D/g, "");
  if (!queryDigits) return false;
  const itemHour = Number(itemDigits.slice(0, 2));
  const itemMinutes = itemDigits.slice(2);
  // 61 finds 06:15 on the way to 615.
  const itemDigitsUnpadded = `${itemHour}${itemMinutes}`;
  if (
    itemDigits.startsWith(queryDigits) ||
    itemDigitsUnpadded.startsWith(queryDigits)
  )
    return true;
  if (queryDigits.length >= 3) return parseTime(queryDigits) === item;
  const queryHour = Number(queryDigits);
  if (trimmed.includes(":")) {
    const minuteQuery = trimmed.split(":")[1]?.replace(/\D/g, "") ?? "";
    return (
      itemHour === queryHour &&
      (!minuteQuery || itemMinutes.startsWith(minuteQuery))
    );
  }
  if (queryDigits.length === 1)
    return itemHour === queryHour || String(itemHour).startsWith(queryDigits);
  return queryHour <= 23 && itemHour === queryHour;
}

export function mount(root: HTMLElement) {
  const calendar = root.querySelector("ui-calendar");
  const autocomplete = root.querySelector("ui-autocomplete");
  const popup = root.querySelector("ui-autocomplete-content");
  const input = root.querySelector("input");
  if (!calendar || !autocomplete || !popup || !input) return;

  // The chosen day's time, which the field returns to when what is typed is no time.
  let time = "12:00";
  // The list shows every time until something is typed or picked.
  let query: string | null = null;

  const showTimes = (reason: string) => {
    const text = query;
    const matches =
      text === null ? times : times.filter((item) => matchesTime(item, text));
    // Only typing highlights the first match.
    autocomplete.autoHighlight = reason === "input-change";
    autocomplete.items = matches;
    popup.classList.toggle("hidden", matches.length === 0);
  };

  calendar.value = todayDate();

  calendar.addEventListener("valuechange", (event) => {
    if (event.detail.value) time = parseTime(input.value) ?? "00:00";
  });
  // On the way down to the input, so the autocomplete reads the formatted text.
  autocomplete.addEventListener(
    "input",
    () => {
      input.value = formatTimeInput(input.value);
    },
    { capture: true },
  );
  autocomplete.addEventListener("valuechange", (event) => {
    query = event.detail.value;
    showTimes(event.detail.reason);
    if (calendar.value && /^\d{2}:\d{2}$/.test(query)) time = query;
  });
  autocomplete.addEventListener("openchange", (event) => {
    if (event.detail.value) showTimes(event.detail.reason);
  });
  input.addEventListener("focus", () => {
    query = null;
    input.select();
  });
  input.addEventListener("blur", () => {
    const typed = parseTime(input.value);
    if (calendar.value) time = typed ?? time;
    autocomplete.value = calendar.value ? time : (typed ?? input.value);
    query = null;
  });
}
